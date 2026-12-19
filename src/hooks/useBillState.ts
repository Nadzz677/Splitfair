import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateBillSummary,
  rescaleBillCurrency,
} from '../domain/calculator';
import { formatChatSummary } from '../domain/chatSummary';
import type { ParsedReceiptItem } from '../domain/ocrParser';
import { createBlankBill, createSampleBill } from '../domain/sampleBill';
import {
  DINER_PALETTE,
  type BillState,
  type CurrencyCode,
  type DiscountType,
  type ReceiptTheme,
} from '../domain/types';
import { decodeBillFromHash, encodeBillToHash } from '../domain/urlCodec';
import {
  MAX_QR_FILE_BYTES,
  clearHostQr,
  getRemainingHours,
  loadHostQr,
  loadRecentBills,
  loadStoredBill,
  saveHostQr,
  saveRecentBill,
  saveStoredBill,
  validateImageFile,
} from '../storage/indexedDb';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'success' | 'error';
  canUndo?: boolean;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useBillState() {
  const [bill, setBill] = useState<BillState>(() => createSampleBill());
  const [recentBills, setRecentBills] = useState<BillState[]>([]);
  const [activeDinerId, setActiveDinerId] = useState<string>('d-nad');
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const undoSnapshotRef = useRef<BillState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const qrUrlRef = useRef<string | null>(null);

  const showToast = useCallback(
    (
      text: string,
      options?: { tone?: 'default' | 'success' | 'error'; canUndo?: boolean },
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        text,
        tone: options?.tone ?? 'default',
        canUndo: options?.canUndo ?? false,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, options?.canUndo ? 6500 : 3200);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  // Boot: check URL hash -> IndexedDB -> sample bill
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const [stored, recent] = await Promise.all([
        loadStoredBill(),
        loadRecentBills(),
      ]);
      if (cancelled) return;
      setRecentBills(recent);

      const rawHash = window.location.hash;
      if (rawHash && rawHash.startsWith('#s=')) {
        const decoded = decodeBillFromHash(rawHash);
        // Strip hash immediately so subsequent edits survive reloads
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search,
        );

        if (decoded.bill) {
          if (stored && !stored.expired) {
            undoSnapshotRef.current = stored.bill;
            showToast(`Loaded Table #${decoded.bill.roomCode} from shared link`, {
              tone: 'success',
              canUndo: true,
            });
          } else {
            showToast(`Loaded Table #${decoded.bill.roomCode} from shared link`, {
              tone: 'success',
            });
          }
          setBill(decoded.bill);
          setActiveDinerId(decoded.bill.diners[0]?.id ?? '');
          await saveStoredBill(decoded.bill);
          setIsHydrated(true);
          return;
        } else if (decoded.error) {
          showToast(decoded.error, { tone: 'error' });
        }
      }

      // Only load local Host QR when viewing the user's own non-expired table (never leak onto a friend's shared link)
      if (!stored?.expired) {
        const storedQr = await loadHostQr();
        if (cancelled) return;
        if (storedQr) {
          if (qrUrlRef.current) {
            URL.revokeObjectURL(qrUrlRef.current);
          }
          const nextUrl = URL.createObjectURL(storedQr);
          qrUrlRef.current = nextUrl;
          setQrUrl(nextUrl);
        }
      }

      if (stored && !stored.expired) {
        setBill(stored.bill);
        setActiveDinerId(stored.bill.diners[0]?.id ?? '');
      } else {
        const initial = createSampleBill();
        setBill(initial);
        setActiveDinerId(initial.diners[0]?.id ?? '');
        if (stored?.expired) {
          showToast('Previous table auto-cleared after 24h.', {
            tone: 'default',
          });
        }
      }

      setIsHydrated(true);
    }

    hydrate();

    return () => {
      cancelled = true;
      if (qrUrlRef.current) {
        URL.revokeObjectURL(qrUrlRef.current);
        qrUrlRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [showToast]);

  // Persist bill changes to IndexedDB with short debounce after initial hydration
  useEffect(() => {
    if (!isHydrated) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void saveStoredBill(bill);
      void saveRecentBill(bill).then((updated) => {
        if (!cancelled) setRecentBills(updated);
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [bill, isHydrated]);

  const summary = useMemo(() => calculateBillSummary(bill), [bill]);
  const remainingHours = useMemo(
    () => getRemainingHours(bill.createdAt),
    [bill.createdAt],
  );
  const effectiveActiveDinerId = useMemo(
    () =>
      bill.diners.some((d) => d.id === activeDinerId)
        ? activeDinerId
        : (bill.diners[0]?.id ?? ''),
    [bill.diners, activeDinerId],
  );

  const toggleItemClaim = useCallback(
    (itemId: string, dinerIdOverride?: string) => {
      const targetDinerId = dinerIdOverride ?? effectiveActiveDinerId;
      if (!targetDinerId) return;

      setBill((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.id !== itemId) return item;
          const exists = item.claimedBy.includes(targetDinerId);
          if (exists) {
            const nextWeights = item.claimWeights
              ? { ...item.claimWeights }
              : undefined;
            if (nextWeights) delete nextWeights[targetDinerId];
            return {
              ...item,
              claimedBy: item.claimedBy.filter((id) => id !== targetDinerId),
              claimWeights: nextWeights,
            };
          }
          return {
            ...item,
            claimedBy: [...item.claimedBy, targetDinerId],
          };
        }),
      }));
    },
    [effectiveActiveDinerId],
  );

  const setItemClaimWeight = useCallback(
    (itemId: string, dinerId: string, weight: number) => {
      const clamped = Number.isFinite(weight)
        ? Math.min(20, Math.max(1, Math.round(weight)))
        : 1;
      setBill((prev) => {
        if (!prev.diners.some((d) => d.id === dinerId)) return prev;
        return {
          ...prev,
          items: prev.items.map((item) => {
            if (item.id !== itemId) return item;
            const claimedBy = item.claimedBy.includes(dinerId)
              ? item.claimedBy
              : [...item.claimedBy, dinerId];
            return {
              ...item,
              claimedBy,
              claimWeights: {
                ...(item.claimWeights ?? {}),
                [dinerId]: clamped,
              },
            };
          }),
        };
      });
    },
    [],
  );

  const addItem = useCallback((name: string, amountCents: number) => {
    const cleaned = name.trim().slice(0, 80);
    if (!cleaned) return;
    const safeAmount = Number.isFinite(amountCents)
      ? Math.min(1_000_000_000, Math.max(0, Math.round(amountCents)))
      : 0;

    setBill((prev) => {
      if (prev.items.length >= 100) return prev;
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: createId('i'),
            name: cleaned,
            amountCents: safeAmount,
            claimedBy: [],
          },
        ],
      };
    });
  }, []);

  const updateItem = useCallback(
    (itemId: string, name: string, amountCents: number) => {
      const cleaned = name.trim().slice(0, 80);
      if (!cleaned) return;
      const safeAmount = Math.max(0, Math.round(amountCents));

      setBill((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? { ...item, name: cleaned, amountCents: safeAmount }
            : item,
        ),
      }));
    },
    [],
  );

  const removeItem = useCallback((itemId: string) => {
    setBill((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
  }, []);

  const addDiner = useCallback((name: string) => {
    const cleaned = name.trim().slice(0, 40);
    if (!cleaned) return;

    const newId = createId('d');
    setBill((prev) => {
      if (prev.diners.length >= 20) return prev;
      const usedColors = new Set(prev.diners.map((d) => d.colorIndex));
      let nextColor = prev.diners.length % DINER_PALETTE.length;
      for (let i = 0; i < DINER_PALETTE.length; i++) {
        if (!usedColors.has(i)) {
          nextColor = i;
          break;
        }
      }
      return {
        ...prev,
        diners: [
          ...prev.diners,
          { id: newId, name: cleaned, colorIndex: nextColor, paid: false },
        ],
      };
    });
    setActiveDinerId(newId);
  }, []);

  const renameDiner = useCallback((dinerId: string, name: string) => {
    const cleaned = name.trim().slice(0, 40);
    if (!cleaned) return;
    setBill((prev) => ({
      ...prev,
      diners: prev.diners.map((d) =>
        d.id === dinerId ? { ...d, name: cleaned } : d,
      ),
    }));
  }, []);

  const removeDiner = useCallback((dinerId: string) => {
    setBill((prev) => {
      if (prev.diners.length <= 1) return prev;
      const remaining = prev.diners.filter((d) => d.id !== dinerId);
      return {
        ...prev,
        paidByDinerId:
          prev.paidByDinerId === dinerId
            ? (remaining[0]?.id ?? null)
            : prev.paidByDinerId,
        diners: remaining,
        items: prev.items.map((item) => {
          const nextWeights = item.claimWeights
            ? { ...item.claimWeights }
            : undefined;
          if (nextWeights) delete nextWeights[dinerId];
          return {
            ...item,
            claimedBy: item.claimedBy.filter((id) => id !== dinerId),
            claimWeights: nextWeights,
          };
        }),
      };
    });
  }, []);

  const toggleDinerPaid = useCallback((dinerId: string) => {
    setBill((prev) => ({
      ...prev,
      diners: prev.diners.map((d) =>
        d.id === dinerId ? { ...d, paid: !d.paid } : d,
      ),
    }));
  }, []);

  const setCurrency = useCallback((nextCurrency: CurrencyCode) => {
    setBill((prev) => rescaleBillCurrency(prev, nextCurrency));
  }, []);

  const setReceiptTheme = useCallback((receiptTheme: ReceiptTheme) => {
    setBill((prev) => ({ ...prev, receiptTheme }));
  }, []);

  const setServiceChargeRate = useCallback((rate: number) => {
    const clamped = Number.isFinite(rate)
      ? Math.round(Math.min(50, Math.max(0, rate)) * 10) / 10
      : 0;
    setBill((prev) => ({ ...prev, serviceChargeRate: clamped }));
  }, []);

  const setSstRate = useCallback((rate: number) => {
    const clamped = Number.isFinite(rate)
      ? Math.round(Math.min(50, Math.max(0, rate)) * 10) / 10
      : 0;
    setBill((prev) => ({ ...prev, sstRate: clamped }));
  }, []);

  const toggleServiceCharge = useCallback(() => {
    setBill((prev) => ({
      ...prev,
      serviceChargeEnabled: !prev.serviceChargeEnabled,
    }));
  }, []);

  const toggleSst = useCallback(() => {
    setBill((prev) => ({
      ...prev,
      sstEnabled: !prev.sstEnabled,
    }));
  }, []);

  const toggleDiscount = useCallback(() => {
    setBill((prev) => {
      const nextEnabled = !prev.discountEnabled;
      const nextValue =
        nextEnabled && prev.discountValue === 0 && prev.discountType === 'percent'
          ? 10
          : prev.discountValue;
      return {
        ...prev,
        discountEnabled: nextEnabled,
        discountValue: nextValue,
      };
    });
  }, []);

  const setDiscountType = useCallback((discountType: DiscountType) => {
    setBill((prev) => ({
      ...prev,
      discountType,
      discountValue:
        discountType === 'percent'
          ? Math.min(100, prev.discountType === 'percent' ? prev.discountValue : 10)
          : 0,
    }));
  }, []);

  const setDiscountValue = useCallback((value: number) => {
    setBill((prev) => {
      if (!Number.isFinite(value)) return { ...prev, discountValue: 0 };
      const next =
        prev.discountType === 'percent'
          ? Math.round(Math.min(100, Math.max(0, value)) * 10) / 10
          : Math.min(1_000_000_000, Math.max(0, Math.round(value)));
      return { ...prev, discountValue: next };
    });
  }, []);

  const setPaidByDinerId = useCallback((dinerId: string | null) => {
    setBill((prev) => ({
      ...prev,
      paidByDinerId: dinerId,
      diners: prev.diners.map((d) =>
        dinerId && d.id === dinerId ? { ...d, paid: true } : d,
      ),
    }));
  }, []);

  const setPaymentNote = useCallback((paymentNote: string) => {
    setBill((prev) => ({
      ...prev,
      paymentNote: paymentNote.slice(0, 120),
    }));
  }, []);

  const setRemarks = useCallback((remarks: string) => {
    setBill((prev) => ({
      ...prev,
      remarks: remarks.slice(0, 200),
    }));
  }, []);

  const splitAllEvenly = useCallback(() => {
    if (bill.items.length === 0 || bill.diners.length === 0) return;
    undoSnapshotRef.current = bill;
    const allIds = bill.diners.map((d) => d.id);
    setBill((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({
        ...item,
        claimedBy: allIds,
      })),
    }));
    showToast(
      `Split all ${bill.items.length} items evenly across ${bill.diners.length} people.`,
      { tone: 'success', canUndo: true },
    );
  }, [bill, showToast]);

  const loadSampleBill = useCallback(() => {
    undoSnapshotRef.current = bill;
    const sample = createSampleBill();
    setBill(sample);
    setActiveDinerId(sample.diners[0]?.id ?? '');
    showToast('Loaded Kopi & Co. Bangsar sample bill.', {
      tone: 'default',
      canUndo: true,
    });
  }, [bill, showToast]);

  const toggleSplitTaxProportionally = useCallback(() => {
    setBill((prev) => ({
      ...prev,
      splitTaxProportionally: !prev.splitTaxProportionally,
    }));
  }, []);

  const setVenueName = useCallback((venueName: string) => {
    setBill((prev) => ({
      ...prev,
      venueName: venueName.slice(0, 80),
    }));
  }, []);

  const resetToBlankBill = useCallback(() => {
    undoSnapshotRef.current = bill;
    const blank = createBlankBill(bill.currency);
    setBill(blank);
    setActiveDinerId(blank.diners[0]?.id ?? '');
    showToast('Started a blank bill.', { tone: 'default', canUndo: true });
  }, [bill, showToast]);

  const restoreUndoBill = useCallback(() => {
    if (!undoSnapshotRef.current) return;
    const previous = undoSnapshotRef.current;
    undoSnapshotRef.current = null;
    setBill(previous);
    setActiveDinerId(previous.diners[0]?.id ?? '');
    dismissToast();
  }, [dismissToast]);

  const switchRecentBill = useCallback(
    (target: BillState) => {
      undoSnapshotRef.current = bill;
      setBill(target);
      setActiveDinerId(target.diners[0]?.id ?? '');
      showToast(`Switched to ${target.venueName} (Table #${target.roomCode}).`, {
        tone: 'default',
        canUndo: true,
      });
    },
    [bill, showToast],
  );

  const getShareUrl = useCallback(() => {
    const hash = encodeBillToHash(bill);
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }, [bill]);

  const shareTableLink = useCallback(async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast('Table link copied — share it in chat!', { tone: 'success' });
      return true;
    } catch {
      showToast('Could not access clipboard. Copy the link from your browser.', {
        tone: 'error',
      });
      return false;
    }
  }, [getShareUrl, showToast]);

  const copyChatSummary = useCallback(async () => {
    const text = formatChatSummary(bill, summary);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Settlement summary copied for chat!', { tone: 'success' });
      return true;
    } catch {
      showToast('Could not copy summary to clipboard.', { tone: 'error' });
      return false;
    }
  }, [bill, summary, showToast]);

  const uploadQrImage = useCallback(
    async (file: File) => {
      setQrError(null);
      const check = await validateImageFile(file, MAX_QR_FILE_BYTES);
      if (!check.valid) {
        setQrError(check.reason);
        return false;
      }

      const saved = await saveHostQr(file);
      if (!saved) {
        setQrError(
          'Could not save QR image in local browser storage (storage quota may be full).',
        );
        return false;
      }
      if (qrUrlRef.current) {
        URL.revokeObjectURL(qrUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      qrUrlRef.current = nextUrl;
      setQrUrl(nextUrl);
      showToast('Host QR saved locally on this device.', { tone: 'success' });
      return true;
    },
    [showToast],
  );

  const removeQrImage = useCallback(async () => {
    await clearHostQr();
    if (qrUrlRef.current) {
      URL.revokeObjectURL(qrUrlRef.current);
      qrUrlRef.current = null;
    }
    setQrUrl(null);
    setQrError(null);
    showToast('Host QR removed.', { tone: 'default' });
  }, [showToast]);

  const importOcrItems = useCallback(
    (parsed: ParsedReceiptItem[], mode: 'append' | 'replace') => {
      const mapped = parsed.map((item) => ({
        id: createId('i'),
        name: item.name.trim().slice(0, 80),
        amountCents: Math.max(0, Math.round(item.amountCents)),
        claimedBy: [] as string[],
      }));

      setBill((prev) => ({
        ...prev,
        items:
          mode === 'replace'
            ? mapped.slice(0, 100)
            : [...prev.items, ...mapped].slice(0, 100),
      }));
      showToast(
        `Added ${mapped.length} scanned ${mapped.length === 1 ? 'item' : 'items'} to receipt.`,
        { tone: 'success' },
      );
    },
    [showToast],
  );

  return {
    bill,
    recentBills,
    summary,
    activeDinerId: effectiveActiveDinerId,
    setActiveDinerId,
    remainingHours,
    qrUrl,
    qrError,
    toast,
    dismissToast,
    toggleItemClaim,
    setItemClaimWeight,
    addItem,
    updateItem,
    removeItem,
    addDiner,
    renameDiner,
    removeDiner,
    toggleDinerPaid,
    setCurrency,
    setReceiptTheme,
    setServiceChargeRate,
    setSstRate,
    toggleServiceCharge,
    toggleSst,
    toggleDiscount,
    setDiscountType,
    setDiscountValue,
    setPaidByDinerId,
    setPaymentNote,
    setRemarks,
    splitAllEvenly,
    loadSampleBill,
    switchRecentBill,
    toggleSplitTaxProportionally,
    setVenueName,
    resetToBlankBill,
    restoreUndoBill,
    getShareUrl,
    shareTableLink,
    copyChatSummary,
    uploadQrImage,
    removeQrImage,
    importOcrItems,
  };
}

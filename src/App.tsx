import { useState } from 'react';
import { DinerSelectorBar } from './components/DinerSelectorBar';
import { EditorialInfoCards } from './components/EditorialInfoCards';
import { MobileSummaryDrawer } from './components/MobileSummaryDrawer';
import { OcrModal } from './components/OcrModal';
import { ReceiptCard } from './components/ReceiptCard';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { SettlementPanel } from './components/SettlementPanel';
import { ShareTableModal } from './components/ShareTableModal';
import { ToastBar } from './components/ToastBar';
import { TopUtilityBar } from './components/TopUtilityBar';
import { useBillState } from './hooks/useBillState';

export default function App() {
  const {
    bill,
    recentBills,
    summary,
    activeDinerId,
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
  } = useBillState();

  const [isEditMode, setIsEditMode] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  return (
    <div className="sage-studio-bg min-h-screen pb-24 text-ink-primary lg:pb-16">
      <div className="print:hidden">
        <TopUtilityBar
          currentRoomCode={bill.roomCode}
          currentCreatedAt={bill.createdAt}
          recentBills={recentBills}
          currency={bill.currency}
          onCurrencyChange={setCurrency}
          onBlankBill={() => {
            setIsEditMode(false);
            resetToBlankBill();
          }}
          onSelectRecentBill={(target) => {
            setIsEditMode(false);
            switchRecentBill(target);
          }}
          onOpenShareModal={() => setIsShareOpen(true)}
        />
      </div>

      <main className="mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6 lg:px-10">
        <div className="print:hidden">
          <DinerSelectorBar
            roomCode={bill.roomCode}
            remainingHours={remainingHours}
            diners={bill.diners}
            activeDinerId={activeDinerId}
            summary={summary}
            isEditMode={isEditMode}
            onSelectDiner={setActiveDinerId}
            onAddDiner={addDiner}
            onRenameDiner={renameDiner}
            onRemoveDiner={removeDiner}
            onSplitAllEvenly={splitAllEvenly}
            hasItems={bill.items.length > 0}
          />
        </div>

        <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1.35fr_0.85fr] xl:gap-9 print:mt-0 print:block">
          <ReceiptCard
            bill={bill}
            summary={summary}
            activeDinerId={activeDinerId}
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode((v) => !v)}
            onOpenOcr={() => setIsOcrOpen(true)}
            onOpenExport={() => setIsPreviewOpen(true)}
            onToggleItemClaim={toggleItemClaim}
            onSetItemClaimWeight={setItemClaimWeight}
            onAddItem={addItem}
            onUpdateItem={updateItem}
            onRemoveItem={removeItem}
            onSetVenueName={setVenueName}
            onSetRemarks={setRemarks}
            onSetServiceChargeRate={setServiceChargeRate}
            onSetSstRate={setSstRate}
            onToggleServiceCharge={toggleServiceCharge}
            onToggleSst={toggleSst}
            onToggleDiscount={toggleDiscount}
            onSetDiscountType={setDiscountType}
            onSetDiscountValue={setDiscountValue}
            onToggleSplitTaxProportionally={toggleSplitTaxProportionally}
            onSetReceiptTheme={setReceiptTheme}
          />

          <div className="print:hidden">
            <SettlementPanel
              bill={bill}
              summary={summary}
              activeDinerId={activeDinerId}
              qrUrl={qrUrl}
              qrError={qrError}
              onSelectDiner={setActiveDinerId}
              onRenameDiner={renameDiner}
              onRemoveDiner={removeDiner}
              onSetPaidByDinerId={setPaidByDinerId}
              onSetPaymentNote={setPaymentNote}
              onTogglePaid={toggleDinerPaid}
              onCopySummary={copyChatSummary}
              onUploadQr={uploadQrImage}
              onRemoveQr={removeQrImage}
            />
          </div>
        </div>

        <div className="print:hidden">
          <EditorialInfoCards onLoadSampleBill={loadSampleBill} />
        </div>
      </main>

      <div className="print:hidden">
        <MobileSummaryDrawer
          bill={bill}
          summary={summary}
          activeDinerId={activeDinerId}
          onTogglePaid={toggleDinerPaid}
          onCopySummary={copyChatSummary}
        />
      </div>

      <OcrModal
        isOpen={isOcrOpen}
        currency={bill.currency}
        onClose={() => setIsOcrOpen(false)}
        onImportItems={importOcrItems}
      />

      <ReceiptPreviewModal
        isOpen={isPreviewOpen}
        bill={bill}
        summary={summary}
        onClose={() => setIsPreviewOpen(false)}
      />

      <ShareTableModal
        isOpen={isShareOpen}
        bill={bill}
        shareUrl={isShareOpen ? getShareUrl() : ''}
        onClose={() => setIsShareOpen(false)}
        onCopyLink={shareTableLink}
      />

      <ToastBar
        toast={toast}
        onUndo={restoreUndoBill}
        onDismiss={dismissToast}
      />
    </div>
  );
}

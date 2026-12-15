import { useState } from 'react';
import { DinerSelectorBar } from './components/DinerSelectorBar';
import { EditorialInfoCards } from './components/EditorialInfoCards';
import { MobileSummaryDrawer } from './components/MobileSummaryDrawer';
import { OcrModal } from './components/OcrModal';
import { ReceiptCard } from './components/ReceiptCard';
import { SettlementPanel } from './components/SettlementPanel';
import { ToastBar } from './components/ToastBar';
import { TopUtilityBar } from './components/TopUtilityBar';
import { useBillState } from './hooks/useBillState';

export default function App() {
  const {
    bill,
    summary,
    activeDinerId,
    setActiveDinerId,
    remainingHours,
    qrUrl,
    qrError,
    toast,
    dismissToast,
    toggleItemClaim,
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
    toggleSplitTaxProportionally,
    setVenueName,
    resetToBlankBill,
    restoreUndoBill,
    shareTableLink,
    copyChatSummary,
    uploadQrImage,
    removeQrImage,
    importOcrItems,
  } = useBillState();

  const [isEditMode, setIsEditMode] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);

  return (
    <div className="sage-studio-bg min-h-screen pb-24 text-ink-primary lg:pb-16">
      <TopUtilityBar
        currency={bill.currency}
        onCurrencyChange={setCurrency}
        onBlankBill={() => {
          setIsEditMode(false);
          resetToBlankBill();
        }}
        onShareTable={shareTableLink}
      />

      <main className="mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6 lg:px-10">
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
        />

        <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1.35fr_0.85fr] xl:gap-9">
          <ReceiptCard
            bill={bill}
            summary={summary}
            activeDinerId={activeDinerId}
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode((v) => !v)}
            onOpenOcr={() => setIsOcrOpen(true)}
            onToggleItemClaim={toggleItemClaim}
            onAddItem={addItem}
            onUpdateItem={updateItem}
            onRemoveItem={removeItem}
            onSetVenueName={setVenueName}
            onSetServiceChargeRate={setServiceChargeRate}
            onSetSstRate={setSstRate}
            onToggleServiceCharge={toggleServiceCharge}
            onToggleSst={toggleSst}
            onToggleSplitTaxProportionally={toggleSplitTaxProportionally}
            onSetReceiptTheme={setReceiptTheme}
          />

          <SettlementPanel
            bill={bill}
            summary={summary}
            activeDinerId={activeDinerId}
            qrUrl={qrUrl}
            qrError={qrError}
            onSelectDiner={setActiveDinerId}
            onRenameDiner={renameDiner}
            onRemoveDiner={removeDiner}
            onTogglePaid={toggleDinerPaid}
            onCopySummary={copyChatSummary}
            onUploadQr={uploadQrImage}
            onRemoveQr={removeQrImage}
          />
        </div>

        <EditorialInfoCards />
      </main>

      <MobileSummaryDrawer
        bill={bill}
        summary={summary}
        activeDinerId={activeDinerId}
        onTogglePaid={toggleDinerPaid}
        onCopySummary={copyChatSummary}
      />

      <OcrModal
        isOpen={isOcrOpen}
        currency={bill.currency}
        onClose={() => setIsOcrOpen(false)}
        onImportItems={importOcrItems}
      />

      <ToastBar
        toast={toast}
        onUndo={restoreUndoBill}
        onDismiss={dismissToast}
      />
    </div>
  );
}

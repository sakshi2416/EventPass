export default function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = 'Confirm',
    busy = false,
    onCancel,
    onConfirm
}) {
    if (!open) return null;

    return (
        <div className="modal-backdrop backdrop-blur-xs" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <div className="modal-card modal-card-sm rounded-2xl bg-white p-6 shadow-xl">
                <h2 id="confirm-title">{title}</h2>
                <p className="confirm-message">{message}</p>
                <div className="modal-actions">
                    <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
                        Keep It
                    </button>
                    <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
                        {busy ? 'Processing...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

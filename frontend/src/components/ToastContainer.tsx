import { useToast } from '../hooks/useToast'

export function ToastContainer() {
  const { toasts, dismissToast } = useToast()

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="alert"
          onClick={() => dismissToast(toast.id)}
          className={`cursor-pointer rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg transition-opacity ${
            toast.variant === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  )
}

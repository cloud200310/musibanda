import { useEffect, useState } from 'react'
import { apiRequest } from '../../lib/api'
import { EmptyState, LoadingState, PageTitle, StatusBadge } from '../../components/admin/AdminUI'
import { formatDate } from '../../components/admin/formatDate'

type PaymentRecord = {
  id: string
  amount: string
  currency: string
  status: string
  payment_type: 'deposit' | 'balance'
  payment_method: string
  reference: string
  created_at: string
  booking_id: string
  event_type: string
  event_date: string
  booking_status: string
  customer_name: string
}

export default function Payments() {
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [processingId, setProcessingId] = useState('')

  useEffect(() => {
    apiRequest<{ payments: PaymentRecord[] }>('/admin/payments')
      .then((result) => setPayments(result.payments))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Could not load payment records.'))
      .finally(() => setLoading(false))
  }, [])

  async function verifyPayment(payment: PaymentRecord, status: 'paid' | 'failed') {
    setProcessingId(payment.id)
    setError('')
    try {
      await apiRequest(`/admin/payments/${payment.id}`, { method: 'PATCH', body: { status } })
      setPayments((current) => current.map((item) => item.id === payment.id ? { ...item, status } : item))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update payment verification.')
    } finally {
      setProcessingId('')
    }
  }

  return (
    <>
      <PageTitle title="Manage Payments" description="Manually verify customer-submitted transfer references. No payment gateway is connected." />
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? <LoadingState /> : payments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-4 font-semibold">Customer / event</th><th className="px-5 py-4 font-semibold">Booking</th><th className="px-5 py-4 font-semibold">Amount</th><th className="px-5 py-4 font-semibold">Method / reference</th><th className="px-5 py-4 font-semibold">Status</th><th className="px-5 py-4 font-semibold">Recorded</th><th className="px-5 py-4 font-semibold">Verify</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{payment.customer_name}</p><p className="text-xs text-slate-500">{payment.event_type} · {payment.payment_type}</p></td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-600">{payment.booking_id.slice(0, 8)}</td>
                    <td className="px-5 py-4 font-semibold text-slate-800">{payment.currency} {Number(payment.amount).toLocaleString()}</td>
                    <td className="px-5 py-4 text-slate-600">{payment.payment_method || '—'}<p className="text-xs text-slate-400">{payment.reference || 'No reference'}</p></td>
                    <td className="px-5 py-4"><StatusBadge value={payment.status} /></td>
                    <td className="px-5 py-4 text-slate-600">{formatDate(payment.created_at)}</td>
                    <td className="px-5 py-4">
                      {payment.status === 'pending' && payment.reference ? (
                        <div className="flex gap-2">
                          <button type="button" disabled={processingId === payment.id} onClick={() => void verifyPayment(payment, 'paid')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50">{processingId === payment.id ? 'Saving…' : 'Verify'}</button>
                          <button type="button" disabled={processingId === payment.id} onClick={() => void verifyPayment(payment, 'failed')} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Reject</button>
                        </div>
                      ) : payment.status === 'pending' ? <span className="text-xs text-slate-400">Waiting for reference</span> : <span className="text-xs text-slate-400">Reviewed</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState>No payment records have been created yet.</EmptyState>}
      </section>
      <p className="mt-3 text-xs text-slate-500">Verify only after checking the transaction with the selected payment provider. Marking a transfer paid confirms the booking; this action does not itself process a payment.</p>
    </>
  )
}
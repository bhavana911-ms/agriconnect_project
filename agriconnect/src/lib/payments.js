export const METHOD_LABEL = { upi: 'UPI', debit_card: 'Debit card', credit_card: 'Credit card' }

export const PAYMENT_STATUS = {
  paid: { text: 'Paid (demo)', cls: 'bg-green-100 text-green-800' },
  refunded: { text: 'Refunded (demo)', cls: 'bg-slate-100 text-slate-600' },
  failed: { text: 'Failed', cls: 'bg-red-100 text-red-700' },
}

export const SETTLEMENT_STATUS = {
  pending: { text: 'Pending: released when the customer collects', cls: 'bg-amber-100 text-amber-800' },
  settled: { text: 'Settled (demo)', cls: 'bg-green-100 text-green-800' },
  cancelled: { text: 'Cancelled', cls: 'bg-red-100 text-red-700' },
}

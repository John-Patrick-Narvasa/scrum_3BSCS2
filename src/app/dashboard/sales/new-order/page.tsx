import { redirect } from 'next/navigation'

export default function NewOrderPage() {
  redirect('/dashboard/sales/orders')
}
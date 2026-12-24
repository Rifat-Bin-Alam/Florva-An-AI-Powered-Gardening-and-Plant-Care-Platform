/**
 * Shared human-readable labels and Badge variants for Florva's
 * Order, Booking, and Payment statuses.
 */
export function getBookingStatusMeta(status) {
  switch (status) {
    case 'pending':
      return { label: 'Pending Confirmation', variant: 'warning' };
    case 'confirmed':
      return { label: 'Confirmed', variant: 'info' };
    case 'in_progress':
      return { label: 'In Progress', variant: 'forest' };
    case 'completed':
      return { label: 'Completed', variant: 'success' };
    case 'rejected':
      return { label: 'Rejected', variant: 'danger' };
    case 'cancelled':
      return { label: 'Cancelled', variant: 'danger' };
    default:
      return { label: status || 'Unknown', variant: 'default' };
  }
}

export function getPaymentStatusMeta(status) {
  switch (status) {
    case 'paid':
      return { label: 'Paid', variant: 'success' };
    case 'pending':
      return { label: 'Pending', variant: 'warning' };
    case 'unpaid':
      return { label: 'Unpaid', variant: 'warning' };
    case 'failed':
      return { label: 'Failed', variant: 'danger' };
    case 'cancelled':
      return { label: 'Cancelled', variant: 'danger' };
    case 'refunded':
      return { label: 'Refunded', variant: 'info' };
    default:
      return { label: status || 'Unpaid', variant: 'warning' };
  }
}

export function getOrderStatusMeta(status) {
  switch (status) {
    case 'pending':
      return { label: 'Pending', variant: 'warning' };
    case 'confirmed':
      return { label: 'Confirmed', variant: 'info' };
    case 'completed':
      return { label: 'Completed', variant: 'info' };
    case 'delivered':
      return { label: 'Delivered', variant: 'success' };
    case 'cancelled':
      return { label: 'Cancelled', variant: 'danger' };
    case 'refunded':
      return { label: 'Refunded', variant: 'danger' };
    default:
      return { label: status || 'Pending', variant: 'default' };
  }
}

export function canPayOrderOnline(order) {
  if (!order) return false;
  if (order.paymentMethod !== 'Online Payment (Stripe)') return false;
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') return false;
  if (['cancelled', 'refunded'].includes(order.orderStatus)) return false;
  return true;
}

export function canPayBookingOnline(booking) {
  if (!booking) return false;
  if (booking.paymentStatus === 'paid' || booking.paymentStatus === 'refunded') return false;
  if (['rejected', 'cancelled'].includes(booking.status)) return false;
  return true;
}

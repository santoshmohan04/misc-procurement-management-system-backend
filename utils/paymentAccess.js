export const managerPaymentFilter = (managerId) => ({
  managerID: String(managerId),
});

export const paymentFilter = (user, paymentId) => {
  if (!user || !user.role) return null;
  if (["ADMIN", "SENIOR", "PROCUREMENT"].includes(user.role))
    return paymentId ? { _id: paymentId } : {};
  if (user.role === "SITE_MANAGER" && user._id) {
    return {
      ...managerPaymentFilter(user._id),
      ...(paymentId ? { _id: paymentId } : {}),
    };
  }
  return null;
};

export const canAccessPayment = (user, payment) => {
  if (!user || !payment) return false;
  if (["ADMIN", "SENIOR", "PROCUREMENT"].includes(user.role)) return true;
  return (
    user.role === "SITE_MANAGER" &&
    String(payment.managerID || "") === String(user._id)
  );
};

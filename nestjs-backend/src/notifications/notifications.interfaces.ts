export type ProcurementEventType =
  | "order.approval"
  | "order.dispatch"
  | "payment.status";

export interface ProcurementEventPayload {
  event: ProcurementEventType;
  entityId: string;
  title: string;
  message: string;
  recipientUserIds?: string[];
  recipientSupplierId?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface FcmNotificationHook {
  sendPush(payload: ProcurementEventPayload): Promise<void>;
}

export interface EmailNotificationHook {
  sendEmail(
    to: string[],
    subject: string,
    body: string,
    payload: ProcurementEventPayload,
  ): Promise<void>;
}

export const FCM_NOTIFICATION_HOOK = Symbol("FCM_NOTIFICATION_HOOK");
export const EMAIL_NOTIFICATION_HOOK = Symbol("EMAIL_NOTIFICATION_HOOK");

import { Inject, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PinoLogger } from "nestjs-pino";
import nodemailer from "nodemailer";
import type { EnvConfig } from "../config/env.js";
import { NotificationsGateway } from "./notifications.gateway.js";
import {
  EMAIL_NOTIFICATION_HOOK,
  FCM_NOTIFICATION_HOOK,
  type EmailNotificationHook,
  type FcmNotificationHook,
  type ProcurementEventPayload,
  type ProcurementEventType,
} from "./notifications.interfaces.js";

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(NotificationsGateway)
    private readonly gateway: NotificationsGateway,
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
    @Inject(PinoLogger) private readonly logger: PinoLogger,
    @Optional()
    @Inject(FCM_NOTIFICATION_HOOK)
    private readonly fcmHook?: FcmNotificationHook,
    @Optional()
    @Inject(EMAIL_NOTIFICATION_HOOK)
    private readonly emailHook?: EmailNotificationHook,
  ) {
    this.logger.setContext(NotificationsService.name);
  }

  async emit(
    event: ProcurementEventType,
    data: Omit<ProcurementEventPayload, "event" | "timestamp"> & {
      emails?: string[];
    },
  ): Promise<void> {
    const payload: ProcurementEventPayload = {
      event,
      entityId: data.entityId,
      title: data.title,
      message: data.message,
      recipientUserIds: data.recipientUserIds,
      recipientSupplierId: data.recipientSupplierId,
      metadata: data.metadata,
      timestamp: new Date().toISOString(),
    };

    this.gateway.broadcast(payload);

    if (this.fcmHook) {
      await this.fcmHook.sendPush(payload).catch((err: unknown) => {
        this.logger.warn({ err, event }, "FCM notification hook failed");
      });
    } else {
      this.logger.debug({ event, entityId: data.entityId }, "FCM hook stub");
    }

    if (data.emails && data.emails.length > 0) {
      if (this.emailHook) {
        await this.emailHook
          .sendEmail(data.emails, data.title, data.message, payload)
          .catch((err: unknown) => {
            this.logger.warn({ err, event }, "Email notification hook failed");
          });
      } else {
        await this.sendDefaultSmtp(data.emails, data.title, data.message);
      }
    }
  }

  private async sendDefaultSmtp(
    to: string[],
    subject: string,
    text: string,
  ): Promise<void> {
    try {
      const transporter = nodemailer.createTransport({
        host: this.config.get("SMTP_HOST", { infer: true }),
        port: this.config.get("SMTP_PORT", { infer: true }),
        secure: false,
      });
      await transporter.sendMail({
        from: this.config.get("EMAIL_FROM", { infer: true }),
        to: to.join(", "),
        subject,
        text,
      });
    } catch (err) {
      this.logger.debug({ err }, "Default SMTP notification skipped/failed");
    }
  }
}

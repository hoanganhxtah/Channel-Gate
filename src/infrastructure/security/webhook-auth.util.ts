import { ForbiddenException, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Constant-time string comparison. Returns false if either value is missing or empty.
 */
export function safeTokenEqual(
  received: string | undefined,
  configured: string | undefined,
): boolean {
  if (!received || !configured) {
    return false;
  }
  const expectedBuf = Buffer.from(configured, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Fail-closed secret token verification for header-based webhooks (Telegram, Zalo).
 */
export function verifyWebhookSecretToken(
  receivedToken: string | undefined,
  configuredToken: string | undefined,
  providerLabel: string,
  logger: Logger,
): void {
  if (!configuredToken) {
    logger.error(
      `[${providerLabel}] Webhook secret token is not configured; rejecting request (fail-closed)`,
    );
    throw new ForbiddenException(`${providerLabel} webhook secret is not configured`);
  }

  if (!safeTokenEqual(receivedToken, configuredToken)) {
    logger.warn(`[${providerLabel}] Rejected webhook with invalid secret token`);
    throw new ForbiddenException(`Invalid ${providerLabel} webhook secret token`);
  }
}

/**
 * Fail-closed Meta HMAC-SHA256 signature verification (X-Hub-Signature-256)
 * for Facebook Messenger & Instagram webhooks.
 */
export function verifyMetaWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string | undefined,
  providerLabel: string,
  logger: Logger,
): void {
  if (!appSecret) {
    logger.error(
      `[${providerLabel}] App secret is not configured; rejecting webhook (fail-closed)`,
    );
    throw new ForbiddenException(`${providerLabel} webhook app secret is not configured`);
  }

  if (!rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    logger.warn(`[${providerLabel}] Rejected webhook with missing or malformed X-Hub-Signature-256`);
    throw new ForbiddenException(`Invalid ${providerLabel} webhook signature`);
  }

  const expectedSignature =
    'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');

  if (!safeTokenEqual(signatureHeader, expectedSignature)) {
    logger.warn(`[${providerLabel}] Rejected webhook with invalid X-Hub-Signature-256`);
    throw new ForbiddenException(`Invalid ${providerLabel} webhook signature`);
  }
}

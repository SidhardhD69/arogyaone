export type GatewayEvent = {
  intentId: string;
  status: 'CAPTURED' | 'FAILED';
  gatewayPaymentId?: string;
  errorCode?: string;
  errorMessage?: string;
};

export interface GatewayAdapter {
  verifySignature(payload: string, signature: string | undefined, sharedSecret: string | undefined): boolean;
  parseEvent(payload: string): GatewayEvent | null;
}

export class NoopGatewayAdapter implements GatewayAdapter {
  verifySignature(payload: string, signature: string | undefined, sharedSecret: string | undefined): boolean {
    if (!sharedSecret) return false;
    return signature === sharedSecret;
  }

  parseEvent(payload: string): GatewayEvent | null {
    try {
      const data = JSON.parse(payload);
      if (!data.intentId || !data.status) return null;
      if (data.status !== 'CAPTURED' && data.status !== 'FAILED') return null;
      return {
        intentId: data.intentId,
        status: data.status,
        gatewayPaymentId: data.gatewayPaymentId,
        errorCode: data.errorCode,
        errorMessage: data.errorMessage
      };
    } catch {
      return null;
    }
  }
}

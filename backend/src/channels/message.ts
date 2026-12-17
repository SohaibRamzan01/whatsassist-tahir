/** Internal envelope after verification by a channel adapter. */
export interface IncomingMessage {
  channel: 'simulator' | 'web' | 'whatsapp'
  businessId: string
  connectionId: string
  externalMessageId: string
  senderId: string
  receivedAt: string
  text: string
}

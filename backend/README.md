# Backend boundary

The first milestone runs entirely in the browser. These folders define the future Express service. No server, API keys or external messaging account are required to use the demo.

| Folder | Responsibility |
| --- | --- |
| src/channels | Adapt a web chat or a future authorized WhatsApp connection to one inbound message format |
| src/routes | Map inbox, catalog, booking and knowledge requests to handlers |
| src/middleware | Verify identity, workspace membership, channel signatures and request limits |
| src/controllers | Validate input and return public response fields |
| src/services | Own database transactions, booking conflicts, message deduplication and manual takeover |
| src/ai | Retrieve business-specific knowledge and request narrowly scoped actions |

## Moving beyond the simulator

1. Authenticate staff and derive the business from a verified membership. For customers, bind the chat session to a server-issued identifier. Never accept an arbitrary business ID as authorization.
2. Record the inbound message once. Route human-controlled threads straight to the inbox.
3. Query the selected business's products and FAQs. Ask for explicit confirmation before booking and check availability in the transaction.
4. Recheck takeover state before sending. Save the response and deliver it through the originating channel. Keep delivery retries separate from booking creation.

Keep simulator traffic separate from live data. The local business switcher demonstrates the design only. Anyone with access to that browser profile can read the demo records.

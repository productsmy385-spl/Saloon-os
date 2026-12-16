# SaloonOS Local Print Agent (preview)

This agent polls one configured salon branch, claims durable receipt jobs, prints through a Windows printer queue or a TCP network printer (RAW port 9100 by default), then acknowledges success/failure.

## Setup
1. Apply the database migrations, including 0004 and 0005.
2. Configure the server environment:
   - `PRINT_AGENT_TOKEN`: a long random secret (same secret as this agent).
   - `PRINT_AGENT_TENANT_ID`: UUID of the tenant that owns the branch.
   - `PRINT_AGENT_BRANCH_ID`: UUID of the branch this agent serves.
3. Exempt the agent API paths from browser-session middleware (already included in the repository middleware).
4. On the Windows PC connected to the printer, install Node.js 20+ and copy `.env.example` to `.env`.
5. Set `SALOONOS_URL`, `PRINT_AGENT_TOKEN`, `PRINT_AGENT_BRANCH_ID`, and printer settings.
6. Run `npm start` from this folder.

## Printer modes
- Windows driver/USB: `PRINTER_TYPE=windows`, set exact `WINDOWS_PRINTER_NAME` as shown in Windows Printers & scanners.
- Ethernet/Wi-Fi: `PRINTER_TYPE=network`, set `NETWORK_PRINTER_HOST` and port (usually 9100; use 9101 only if configured by the printer).

## Safety and limitations
- Use a unique high-entropy token per branch deployment. Keep it private and rotate it if exposed.
- The token is a shared deployment secret in this first preview; the platform must run one configured branch agent per deployment/environment. Multi-device self-service pairing, encrypted token storage, agent heartbeat, offline spool/retry policy and robust printer capability discovery are future work.
- The agent sends plain text receipts; exact font width, cutter commands and character encoding vary by printer. Test on a non-customer copy before production.
- Failed jobs are marked failed and visible in the print queue; automatic retry is not yet enabled to avoid duplicate receipts.

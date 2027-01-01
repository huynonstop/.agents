---
title: Viem and Wagmi Integration
impact: HIGH
impactDescription: correct EVM client setup, reads, writes, and React wallet UX
tags: viem, wagmi, ethereum, evm, blockchain, wallet
---

## Viem and Wagmi Integration

Use **viem** for TypeScript EVM clients. Use **wagmi** (built on viem) for React/Next.js wallet UX.

### Decision guide

| Building... | Use |
| --- | --- |
| Node.js script/backend | viem with `http()` transport |
| React/Next.js frontend | wagmi hooks |
| Real-time event monitoring | viem with `webSocket()` transport |
| Browser wallet integration | wagmi or viem `custom()` transport |

### Installation

```bash
npm install viem
# React apps
npm install wagmi viem @tanstack/react-query
```

### Clients and transports

| Client | Purpose |
| --- | --- |
| PublicClient | Read-only: balances, contracts, logs |
| WalletClient | Writes: send transactions, sign messages |

| Transport | Use case |
| --- | --- |
| `http()` | Standard RPC (most common) |
| `webSocket()` | Real-time subscriptions |
| `custom()` | Browser wallets (`window.ethereum`) |

**Incorrect (ad-hoc JSON-RPC without typed clients):**

```typescript
const res = await fetch(rpcUrl, {
  method: 'POST',
  body: JSON.stringify({
    jsonrpc: '2.0',
    method: 'eth_getBalance',
    params: [address, 'latest'],
    id: 1,
  }),
})
```

**Correct (typed public client):**

```typescript
import { createPublicClient, http, formatEther } from 'viem'
import { mainnet } from 'viem/chains'

const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})

const balance = await client.getBalance({
  address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
})
console.log(`Balance: ${formatEther(balance)} ETH`)
```

### Simulate before write

**Incorrect (write without simulation):**

```typescript
const hash = await walletClient.writeContract({
  address: token,
  abi,
  functionName: 'transfer',
  args: [to, amount],
})
```

**Correct (simulate, then write, then wait):**

```typescript
const { request } = await publicClient.simulateContract({
  address: token,
  abi,
  functionName: 'transfer',
  args: [to, amount],
  account,
})
const hash = await walletClient.writeContract(request)
await publicClient.waitForTransactionReceipt({ hash })
```

### Detailed references

Load as needed:

- [Clients and transports](../references/clients-and-transports.md)
- [Reading data](../references/reading-data.md)
- [Writing transactions](../references/writing-transactions.md)
- [Accounts and keys](../references/accounts-and-keys.md)
- [Contract patterns](../references/contract-patterns.md)
- [Wagmi React](../references/wagmi-react.md)

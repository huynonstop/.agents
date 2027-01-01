---
name: ethereum-wingman
description: Use when building or editing frontend UI for EVM dApps — transaction buttons, token approve flows, address display, token amount formatting, wallet UX, or security review. Triggers on dApp, DeFi, Ethereum, EVM, web3, Base, Arbitrum, Optimism, Polygon, Ronin, wallet interaction, token UI, or blockchain frontend tasks.
---

# Ethereum Wingman

Frontend UX guide for EVM dApp development. Framework-agnostic patterns using wagmi + viem.

---

## Token Approvals & Security

Check a change against "Common Gotchas" below before you write it if it touches:
- Token approvals (`approve`, `allowance`, `transferFrom`)
- Token transfers (`transfer`, `safeTransfer`)
- Price calculations or oracle usage
- Vault deposits/withdrawals

Those gotchas are the exact mistakes that lose real money.

---

## Frontend UX Rules

### Rule 1: Every Onchain Button — Loader + Disable

Every button that triggers a blockchain transaction must:
1. Disable immediately on click
2. Show a loader/spinner ("Approving...", "Staking...")
3. Stay disabled until the transaction confirms on-chain
4. Show success/error feedback when done

```typescript
const [isApproving, setIsApproving] = useState(false);
const [isStaking, setIsStaking] = useState(false);

<button
  disabled={isApproving}
  onClick={async () => {
    setIsApproving(true);
    try {
      const hash = await writeContractAsync({ ... });
      await waitForTransactionReceipt(config, { hash });
    } catch (e) {
      toast.error("Approval failed");
    } finally {
      setIsApproving(false);
    }
  }}
>
  {isApproving ? "Approving..." : "Approve"}
</button>
```

**NEVER use a single shared `isLoading` for multiple buttons.** Each action gets its own loading state. A shared state shows wrong loading text when the UI conditionally switches between buttons.

### Rule 2: Three-Button Flow — Network → Approve → Action

When a user needs to approve tokens then perform an action, there are THREE states. Show exactly ONE button at a time:

```
1. Wrong network?       → "Switch to [Chain]" button
2. Not enough approved? → "Approve [Token]" button
3. Enough approved?     → "Stake" / "Deposit" / action button
```

```typescript
const { data: allowance } = useReadContract({
  address: tokenAddress,
  abi: erc20Abi,
  functionName: "allowance",
  args: [address, spenderAddress],
});

const needsApproval = !allowance || allowance < parseUnits(amount, decimals);
const wrongNetwork = chain?.id !== targetChainId;

{wrongNetwork ? (
  <button onClick={() => switchChain({ chainId: targetChainId })} disabled={isSwitching}>
    {isSwitching ? "Switching..." : `Switch to ${targetChainName}`}
  </button>
) : needsApproval ? (
  <button onClick={handleApprove} disabled={isApproving}>
    {isApproving ? "Approving..." : `Approve ${tokenSymbol}`}
  </button>
) : (
  <button onClick={handleAction} disabled={isActing}>
    {isActing ? "Processing..." : actionLabel}
  </button>
)}
```

**Critical:** Always read allowance via a hook so UI auto-updates after tx confirms. Never rely on local state alone. Wrong network check MUST come first — approving on the wrong chain silently fails.

### Rule 3: Address Display

Every Ethereum address shown to users must be:
- Truncated (`0x1234...5678`)
- Copyable on click
- Linked to block explorer
- ENS-resolved when available

```typescript
function AddressDisplay({ address }: { address: `0x${string}` }) {
  const { data: ensName } = useEnsName({ address });
  const explorer = useBlockExplorer();

  return (
    <a href={`${explorer}/address/${address}`} target="_blank" rel="noopener">
      {ensName || `${address.slice(0, 6)}...${address.slice(-4)}`}
    </a>
  );
}
```

Never render raw hex strings. Never show full 42-char addresses in UI.

### Rule 4: Token Amounts — Decimals & USD

**Decimals vary per token.** USDC/USDT = 6, WBTC = 8, most others = 18.

```typescript
import { formatUnits, parseUnits } from "viem";

const displayAmount = formatUnits(rawAmount, token.decimals);

const rawAmount = parseUnits(userInput, token.decimals);
```

**Always show USD equivalent** next to token amounts:

```typescript
// Display
<span>1,000 USDC (~$1,000.00)</span>

// Input with live preview
<input value={amount} onChange={...} />
<span className="text-sm text-muted">
  ≈ ${(parseFloat(amount || "0") * tokenPrice).toFixed(2)}
</span>
```

Where to get prices:
- **DexScreener:** `https://api.dexscreener.com/latest/dex/tokens/{address}`
- **Coingecko:** `https://api.coingecko.com/api/v3/simple/token_price/{platform}`
- **On-chain:** Chainlink oracle or Uniswap quoter

### Rule 5: Transaction Confirmation UX

Users need clear feedback through the full tx lifecycle:

```
1. User clicks     → Button disables, shows spinner
2. Wallet opens    → Show "Confirm in wallet..."
3. Tx submitted    → Show "Transaction pending..." with explorer link
4. Tx confirmed    → Show success toast, update balances
5. Tx failed       → Show error with human-readable message, re-enable button
```

```typescript
try {
  const hash = await writeContractAsync({ ... });
  toast.info(<>Tx pending: <a href={`${explorer}/tx/${hash}`}>View</a></>);
  const receipt = await waitForTransactionReceipt(config, { hash });
  if (receipt.status === "success") {
    toast.success("Transaction confirmed!");
  } else {
    toast.error("Transaction reverted");
  }
} catch (e) {
  if (e.name === "UserRejectedRequestError") {
    toast.info("Transaction cancelled");
  } else {
    toast.error(parseContractError(e));
  }
}
```

### Rule 6: Wallet Connection States

Handle all wallet states explicitly:

```
Not connected  → "Connect Wallet" button (prominent)
Connecting     → Loading spinner
Connected      → Show address + chain + disconnect option
Wrong network  → Warning banner + switch button
```

Never show transaction buttons to disconnected users. Always gate on `isConnected` before rendering any on-chain interaction UI.

---

## TOKEN APPROVAL BEST PRACTICES

1. **Never use infinite approvals** — approve exact amounts only
2. **Show current allowance** so users know what's already approved
3. **Auto-detect if approval is needed** before showing the approve button
4. **Revoke UI** — provide a way to revoke (set allowance to 0)

```typescript
// Exact approval only
await writeContractAsync({
  address: tokenAddress,
  abi: erc20Abi,
  functionName: "approve",
  args: [spender, exactAmount], // NOT MaxUint256
});
```

---

## COMMON GOTCHAS

> Full details with code examples: see `references/critical-gotchas.md`

### 1. Token Decimals
USDC/USDT = 6 decimals, WBTC = 8. Assuming 18 decimals for USDC means transferring 1 trillion tokens instead of 1.

### 2. BigInt Handling
All on-chain values are `bigint` in viem. Never convert to `Number` for math — precision loss above 2^53.

```typescript
// BAD
const total = Number(balance) + Number(reward);

// GOOD
const total = balance + reward; // bigint arithmetic
```

### 3. Stale Reads After Writes
After a write tx confirms, cached reads are stale. Invalidate queries:

```typescript
const queryClient = useQueryClient();
await waitForTransactionReceipt(config, { hash });
queryClient.invalidateQueries({ queryKey: ["readContract"] });
```

### 4. Gas Estimation Failures
If `estimateGas` fails, the tx will revert. Show the revert reason instead of letting the user waste gas.

### 5. Chain-Specific Behavior
- L2s (Base, Arbitrum, Optimism) have different gas models
- Some chains need different confirmation counts
- Token addresses differ per chain — never hardcode cross-chain

### 6. Permit2 & Gasless Approvals
Modern dApps use Permit2 or EIP-2612 `permit()` for single-tx approve+action. If the protocol supports it, prefer permit over separate approve transactions.

---

## SECURITY REVIEW (Frontend)

Before shipping, verify:
- [ ] No infinite approvals (exact amounts only)
- [ ] All user inputs validated before tx submission
- [ ] Slippage protection on swaps (user-configurable, sane default)
- [ ] Transaction simulation before sending (catch reverts early)
- [ ] No private keys or sensitive data in frontend code
- [ ] RPC endpoints not hardcoded (use env vars)
- [ ] Contract addresses verified against official sources
- [ ] Error messages don't leak internal details

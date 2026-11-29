# Fairness Verification & Cryptographic Auditing

## 1. Provably Fair Verification Pipeline

1. **Pre-Commitment Phase:**
   Prior to round opening, the operator publishes a commitment hash:
   $$H = \text{SHA256}(\text{ServerSeed})$$
   The player's client receives and logs $H$ while $\text{ServerSeed}$ remains secret.

2. **Revealed Plaintext Phase:**
   Upon settlement, the server reveals plaintext $\text{ServerSeed}$.

3. **Client-Side Verification Algorithm:**
   * Step 1: Compute $\text{Hash}_{\text{computed}} = \text{SHA256}(\text{ServerSeed})$.
   * Step 2: Assert $\text{Hash}_{\text{computed}} == H$. If false, the operator has tampered with the outcome.
   * Step 3: Compute $\text{Digest} = \text{HMAC-SHA256}(\text{Key} = \text{ServerSeed}, \text{Msg} = \text{ClientSeed} + ":" + \text{RoundID})$.
   * Step 4: Extract first 4 bytes as big-endian unsigned 32-bit integer $I$.
   * Step 5: Derive winning digit $D = I \pmod{10}$.
   * Step 6: Map digit $D$ to colors according to the official game rules.

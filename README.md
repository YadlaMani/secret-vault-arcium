# Soteria -Decentralized Digilocker for Personal Data

## The Problem We Are Solving

Personal data is fragmented, insecure, and controlled by centralized entities. Sharing sensitive information (medical, identity, financial, legal, communication) is risky, and compliance with privacy regulations is complex and costly. Users lack true ownership and control over their data.

## Why It Matters

- **Privacy:** Protects your most sensitive information from leaks and unauthorized access.
- **Security:** Eliminates single points of failure and centralized trust.
- **Compliance:** Makes regulatory requirements (HIPAA, GDPR, etc.) easy to meet.
- **User Empowerment:** You decide who can access or share your data, with full auditability.
- **Trustless Sharing:** Enables secure, verifiable sharing on public blockchains using Arcium MPC.

## Vision: Privacy-First Personal Data Vault

In a digital world, individuals generate and share vast amounts of personal data—medical records, identity documents, financial statements, legal papers, and more. Traditional storage and sharing solutions expose users to privacy risks, centralized trust issues, and regulatory hurdles.

This project reimagines personal data management:
A decentralized digilocker built on Arcium’s MPC network, enabling users to securely store, manage, and share any type of personal data—encrypted, private, and fully under their control.

## Why Decentralized Digilocker?

- **Universal Data Vault:** Store medical, identity, financial, legal, and communication records in one encrypted vault.
- **User Sovereignty:** Only the data owner can authorize access or sharing.
- **Regulatory Compliance:** Built-in privacy controls for HIPAA, GDPR, and other standards.
- **Trustless Sharing:** No single party ever has full access to your data.
- **Auditability:** All access and sharing events are transparently logged on-chain.

## Unique Features

- **Multi-Format Support:** Store documents, images, certificates, and structured data.
- **Granular Permissions:** Share specific data fields or documents with selected authorities, organizations, or individuals.
- **Time-Limited Access:** Grant temporary access to data, automatically revoked after expiry.
- **Zero-Knowledge Proofs:** Prove possession or validity of data (e.g., age, citizenship) without revealing the actual document.
- **Automated Compliance:** Smart contracts enforce regulatory requirements for each data type.
- **Multi-Device Access:** Securely access your digilocker from any device, anywhere.
- **Recovery Mechanisms:** Social recovery and multi-party key management to prevent data loss.
- **Event-Driven Sharing:** Automatically share data with authorities in emergencies (e.g., medical records during hospitalization).
- **Integration APIs:** Connect with government portals, banks, hospitals, and other service providers.

## Supported Data Types & Modules

The project supports confidential storage and sharing of:

- **Identity Data** (`identity_data.rs`):
  - Fields: identity ID, date of birth, nationality code, government ID hash, biometric hash, authentication level
- **Financial Data** (`financial_data.rs`):
  - Fields: record ID, account hash, bank code, balance, transaction count, last transaction hash
- **Legal Data** (`legal_data.rs`):
  - Fields: case ID, citizen ID hash, case type, court name, filing data, sealed status
- **Contract Data** (`contract_data.rs`):
  - Fields: contract ID, company hash, partner hash, contract type, effective date, expiry date
- **Communication Data** (`communication_data.rs`):
  - Fields: message ID, sender hash, receiver hash, timestamp, message hash, location (lat/long)

All data is encrypted client-side and stored on-chain. Sharing is performed via confidential MPC flows, ensuring only authorized recipients can decrypt.

## Technical Architecture

- **Solana Anchor Program** (`programs/share_secret_data`):
  - Implements all on-chain logic for storing, initializing, and sharing data
  - Modularized by data type in `src/instructions/`
  - Uses custom account structs for each data type
- **Confidential Computing Instructions** (`encrypted-ixs`):
  - Arcis-based Rust circuits for off-chain MPC
  - Defines computation flows for each data type
- **Test Suite** (`tests/share_secret_data.ts`):
  - End-to-end tests for storing, sharing, and verifying confidential data
  - Demonstrates encryption, sharing, and decryption flows for all supported types

## Data Flow & Security

1. **Initialization:**
   - Each data type has an initialization instruction (e.g., `init_share_identity_data_comp_def`)
2. **Storage:**
   - Data is encrypted client-side and stored via instructions (e.g., `storeIdentityData`)
3. **Sharing:**
   - Sharing instructions queue confidential computation (e.g., `shareIdentityData`)
   - MPC network performs computation and emits on-chain events
4. **Decryption:**
   - Only the intended recipient (with the correct private key) can decrypt the shared data
5. **Auditability:**
   - All events (storage, sharing, access) are logged on-chain for transparency

## Example Usage

See [`tests/share_secret_data.ts`](tests/share_secret_data.ts) for full flows. Example:

```typescript
// Store encrypted identity data
await program.methods.storeIdentityData(...ciphertext).rpc();

// Share identity data confidentially
await program.methods.shareIdentityData(...params).rpc();

// Listen for on-chain event and decrypt
const event = await awaitEvent("receivedIdentityDataEvent");
const decrypted = cipher.decrypt([...eventFields], event.nonce);
```

## Project Structure

- `programs/share_secret_data/`
  - `src/lib.rs`: Main program logic and entrypoints
  - `src/instructions/`: Modules for each data type
- `encrypted-ixs/`
  - `src/lib.rs`: Confidential computation circuits
- `tests/share_secret_data.ts`: End-to-end test suite

## Advanced Features & Future Directions

- **Threshold Encryption & Cheater Detection:**
  - MPC flows require cooperation of multiple nodes; malicious behavior is detected and prevented
- **Extensible Data Types:**
  - Easily add new modules for additional personal data types
- **Cross-Chain & DID Integration:**
  - Future support for decentralized identity standards and interoperability
- **Automated Compliance & Policy Enforcement:**
  - Smart contracts can enforce custom privacy/compliance policies per data type
- **Recovery & Governance:**
  - Social recovery and community-driven governance for vault access and rules

## Getting Started

1. Clone the repo and install dependencies
2. Build and deploy the Solana program
3. Run the test suite to see confidential data flows in action
4. Integrate with your own client for custom digilocker applications

## License

MIT

---

This project is a step towards a future where individuals truly own, control, and share their personal data—securely, privately, and seamlessly.

## How It Works

- **Encrypted Storage:** All data is encrypted client-side before being stored on-chain.
- **MPC Network:** Confidential computations and sharing are performed by a decentralized network of nodes.
- **Selective Sharing:** Data is encrypted for the recipient’s public key; only they can decrypt.
- **On-Chain Audit Trail:** Every access and sharing event is recorded for transparency and compliance.
- **Secure Computation:** The MPC network can process encrypted data (e.g., verify eligibility) without ever seeing the plaintext.

## Architecture

- **Solana Program:** Core logic in the `programs` directory.
- **Confidential Instructions:** Encrypted computation flows in `encrypted-ixs`.
- **Data Circuits:** Custom circuits for each data type (medical, identity, financial, etc.).
- **Anchor Integration:** Seamless with Solana’s account model and Anchor framework.

## Example Use Cases

- **Medical Emergencies:** Instantly share encrypted medical records with hospitals.
- **KYC/AML:** Prove identity or financial status to banks without exposing full documents.
- **Government Services:** Share verified documents with authorities for benefits or compliance.
- **Legal Proceedings:** Grant lawyers or courts access to specific legal documents.
- **Personal Data Management:** Maintain a lifelong, portable, and secure vault for all personal data.

## Getting Started

1. Initialize your digilocker vault.
2. Encrypt and store personal data.
3. Share data securely with authorized parties.
4. Monitor access and sharing events on-chain.

See the test file (`share_personal_data.ts`) for a full demonstration.

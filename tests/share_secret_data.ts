import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { ShareSecretData } from "../target/types/share_secret_data";
import { randomBytes } from "crypto";
import {
  awaitComputationFinalization,
  getArciumEnv,
  getCompDefAccOffset,
  getArciumAccountBaseSeed,
  getArciumProgAddress,
  uploadCircuit,
  buildFinalizeCompDefTx,
  RescueCipher,
  deserializeLE,
  getMXEPublicKey,
  getMXEAccAddress,
  getMempoolAccAddress,
  getCompDefAccAddress,
  getExecutingPoolAccAddress,
  getComputationAccAddress,
  x25519,
} from "@arcium-hq/client";
import * as fs from "fs";
import * as os from "os";
import { expect } from "chai";

describe("ShareSecretData", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.ShareSecretData as Program<ShareSecretData>;
  const provider = anchor.getProvider();

  type Event = anchor.IdlEvents<(typeof program)["idl"]>;
  const awaitEvent = async <E extends keyof Event>(
    eventName: E
  ): Promise<Event[E]> => {
    let listenerId: number;
    const event = await new Promise<Event[E]>((res) => {
      listenerId = program.addEventListener(eventName, (event) => {
        res(event);
      });
    });
    await program.removeEventListener(listenerId);

    return event;
  };

  const arciumEnv = getArciumEnv();
  it("can store and share identity data confidentially!", async () => {
    const owner = readKpJson(`${os.homedir()}/.config/solana/id.json`);

    const mxePublicKey = await getMXEPublicKeyWithRetry(
      provider as anchor.AnchorProvider,
      program.programId
    );

    console.log("MXE x25519 pubkey is", mxePublicKey);

    console.log("Initializing share identity data computation definition");
    const initSIDSig = await initShareIdentityDataCompDef(
      program,
      owner,
      false
    );
    console.log(
      "Share identity data computation definition initialized with signature",
      initSIDSig
    );

    const senderPrivateKey = x25519.utils.randomPrivateKey();
    const senderPublicKey = x25519.getPublicKey(senderPrivateKey);
    const sharedSecret = x25519.getSharedSecret(senderPrivateKey, mxePublicKey);
    const cipher = new RescueCipher(sharedSecret);

    const identityId = BigInt(1234567890);
    const dob = BigInt(19900101); // YYYYMMDD numeric representation
    const nationalityCode = BigInt(356); // e.g. numeric country code
    const govtIdHash = BigInt(0xdeadbeef); // placeholder hash
    const biometricHash = BigInt(0xcafebabe); // placeholder hash
    const authLevel = BigInt(3);

    const identityData = [
      identityId,
      dob,
      nationalityCode,
      govtIdHash,
      biometricHash,
      authLevel,
    ];

    const nonce = randomBytes(16);
    const ciphertext = cipher.encrypt(identityData, nonce);

    const storeSig = await program.methods
      .storeIdentityData(
        ciphertext[0],
        ciphertext[1],
        ciphertext[2],
        ciphertext[3],
        ciphertext[4],
        ciphertext[5]
      )
      .rpc({ commitment: "confirmed" });
    console.log("Store sig is ", storeSig);

    const receiverSecretKey = x25519.utils.randomPrivateKey();
    const receiverPubKey = x25519.getPublicKey(receiverSecretKey);
    const receiverNonce = randomBytes(16);

    const receivedIdentityDataEventPromise = awaitEvent(
      "receivedIdentityDataEvent"
    );

    const computationOffset = new anchor.BN(randomBytes(8), "hex");

    const queueSig = await program.methods
      .shareIdentityData(
        computationOffset,
        Array.from(receiverPubKey),
        new anchor.BN(deserializeLE(receiverNonce).toString()),
        Array.from(senderPublicKey),
        new anchor.BN(deserializeLE(nonce).toString())
      )
      .accountsPartial({
        computationAccount: getComputationAccAddress(
          program.programId,
          computationOffset
        ),
        clusterAccount: arciumEnv.arciumClusterPubkey,
        mxeAccount: getMXEAccAddress(program.programId),
        mempoolAccount: getMempoolAccAddress(program.programId),
        executingPool: getExecutingPoolAccAddress(program.programId),
        compDefAccount: getCompDefAccAddress(
          program.programId,
          Buffer.from(getCompDefAccOffset("share_identity_data")).readUInt32LE()
        ),
        identityData: PublicKey.findProgramAddressSync(
          [Buffer.from("identity_data"), owner.publicKey.toBuffer()],
          program.programId
        )[0],
      })
      .rpc({ commitment: "confirmed" });
    console.log("Queue sig is ", queueSig);

    const finalizeSig = await awaitComputationFinalization(
      provider as anchor.AnchorProvider,
      computationOffset,
      program.programId,
      "confirmed"
    );
    console.log("Finalize sig is ", finalizeSig);

    const receiverSharedSecret = x25519.getSharedSecret(
      receiverSecretKey,
      mxePublicKey
    );
    const receiverCipher = new RescueCipher(receiverSharedSecret);

    const receivedIdentityDataEvent = await receivedIdentityDataEventPromise;

    // Decrypt all identity data fields
    const decryptedFields = receiverCipher.decrypt(
      [
        receivedIdentityDataEvent.identityId,
        receivedIdentityDataEvent.dob,
        receivedIdentityDataEvent.nationalityCode,
        receivedIdentityDataEvent.govtIdHash,
        receivedIdentityDataEvent.biometricHash,
        receivedIdentityDataEvent.authLevel,
      ],
      new Uint8Array(receivedIdentityDataEvent.nonce)
    );

    // Verify all fields match the original data
    expect(decryptedFields[0]).to.equal(
      identityData[0],
      "Identity ID mismatch"
    );
    expect(decryptedFields[1]).to.equal(identityData[1], "DOB mismatch");
    expect(decryptedFields[2]).to.equal(
      identityData[2],
      "Nationality code mismatch"
    );
    expect(decryptedFields[3]).to.equal(
      identityData[3],
      "Government ID hash mismatch"
    );
    expect(decryptedFields[4]).to.equal(
      identityData[4],
      "Biometric hash mismatch"
    );
    expect(decryptedFields[5]).to.equal(identityData[5], "Auth level mismatch");

    console.log("All identity data fields successfully decrypted and verified");
  });
  it("can store and share financial data confidentially!", async () => {
    const owner = readKpJson(`${os.homedir()}/.config/solana/id.json`);

    const mxePublicKey = await getMXEPublicKeyWithRetry(
      provider as anchor.AnchorProvider,
      program.programId
    );

    console.log("MXE x25519 pubkey is", mxePublicKey);

    console.log("Initializing share financial data computation definition");
    const initSPDSig = await initShareFinancialDataCompDef(
      program,
      owner,
      false
    );
    console.log(
      "Share financial data computation definition initialized with signature",
      initSPDSig
    );

    const senderPrivateKey = x25519.utils.randomPrivateKey();
    const senderPublicKey = x25519.getPublicKey(senderPrivateKey);
    const sharedSecret = x25519.getSharedSecret(senderPrivateKey, mxePublicKey);
    const cipher = new RescueCipher(sharedSecret);

    const recordId = BigInt(1);
    const accountHash = BigInt(2);
    const bankCode = BigInt(3);
    const balanceCents = BigInt(10000); // $100.00
    const transactionCount = BigInt(42);
    const lastTxHash = BigInt(5);

    const financialData = [
      recordId,
      accountHash,
      bankCode,
      balanceCents,
      transactionCount,
      lastTxHash,
    ];

    const nonce = randomBytes(16);
    const ciphertext = cipher.encrypt(financialData, nonce);

    const storeSig = await program.methods
      .storeFinancialData(
        ciphertext[0],
        ciphertext[1],
        ciphertext[2],
        ciphertext[3],
        ciphertext[4],
        ciphertext[5]
      )
      .rpc({ commitment: "confirmed" });
    console.log("Store sig is ", storeSig);

    const receiverSecretKey = x25519.utils.randomPrivateKey();
    const receiverPubKey = x25519.getPublicKey(receiverSecretKey);
    const receiverNonce = randomBytes(16);

    const receivedFinancialDataEventPromise = awaitEvent(
      "receivedFinancialDataEvent"
    );

    const computationOffset = new anchor.BN(randomBytes(8), "hex");

    const queueSig = await program.methods
      .shareFinancialData(
        computationOffset,
        Array.from(receiverPubKey),
        new anchor.BN(deserializeLE(receiverNonce).toString()),
        Array.from(senderPublicKey),
        new anchor.BN(deserializeLE(nonce).toString())
      )
      .accountsPartial({
        computationAccount: getComputationAccAddress(
          program.programId,
          computationOffset
        ),
        clusterAccount: arciumEnv.arciumClusterPubkey,
        mxeAccount: getMXEAccAddress(program.programId),
        mempoolAccount: getMempoolAccAddress(program.programId),
        executingPool: getExecutingPoolAccAddress(program.programId),
        compDefAccount: getCompDefAccAddress(
          program.programId,
          Buffer.from(
            getCompDefAccOffset("share_financial_data")
          ).readUInt32LE()
        ),
        financialData: PublicKey.findProgramAddressSync(
          [Buffer.from("financial_data"), owner.publicKey.toBuffer()],
          program.programId
        )[0],
      })
      .rpc({ commitment: "confirmed" });
    console.log("Queue sig is ", queueSig);

    const finalizeSig = await awaitComputationFinalization(
      provider as anchor.AnchorProvider,
      computationOffset,
      program.programId,
      "confirmed"
    );
    console.log("Finalize sig is ", finalizeSig);

    const receiverSharedSecret = x25519.getSharedSecret(
      receiverSecretKey,
      mxePublicKey
    );
    const receiverCipher = new RescueCipher(receiverSharedSecret);

    const receivedFinancialDataEvent = await receivedFinancialDataEventPromise;

    // Decrypt all financial data fields
    const decryptedFields = receiverCipher.decrypt(
      [
        receivedFinancialDataEvent.recordId,
        receivedFinancialDataEvent.accountHash,
        receivedFinancialDataEvent.bankCode,
        receivedFinancialDataEvent.balanceCents,
        receivedFinancialDataEvent.transactionCount,
        receivedFinancialDataEvent.lastTxHash,
      ],
      new Uint8Array(receivedFinancialDataEvent.nonce)
    );

    // Verify all fields match the original data
    expect(decryptedFields[0]).to.equal(financialData[0], "Record ID mismatch");
    expect(decryptedFields[1]).to.equal(
      financialData[1],
      "Account Hash mismatch"
    );
    expect(decryptedFields[2]).to.equal(financialData[2], "Bank code mismatch");
    expect(decryptedFields[3]).to.equal(
      financialData[3],
      "Balance cents mismatch"
    );
    expect(decryptedFields[4]).to.equal(
      financialData[4],
      "Transaction count mismatch"
    );
    expect(decryptedFields[5]).to.equal(
      financialData[5],
      "Last transaction hash mismatch"
    );

    console.log(
      "All financial data fields successfully decrypted and verified"
    );
  });

  it("can store and share legal data confidentially!", async () => {
    const owner = readKpJson(`${os.homedir()}/.config/solana/id.json`);

    const mxePublicKey = await getMXEPublicKeyWithRetry(
      provider as anchor.AnchorProvider,
      program.programId
    );

    console.log("MXE x25519 pubkey is", mxePublicKey);

    console.log("Initializing share legal data computation definition");
    const initSPDSig = await initShareLegalDataCompDef(program, owner, false);
    console.log(
      "Share legal data computation definition initialized with signature",
      initSPDSig
    );

    const senderPrivateKey = x25519.utils.randomPrivateKey();
    const senderPublicKey = x25519.getPublicKey(senderPrivateKey);
    const sharedSecret = x25519.getSharedSecret(senderPrivateKey, mxePublicKey);
    const cipher = new RescueCipher(sharedSecret);

    const caseId = BigInt(1);
    const citizenIdHash = BigInt(2);
    const caseType = BigInt(3);
    const courtName = BigInt(4);
    const filingData = BigInt(5);
    const sealed = BigInt(6);
    const legalData = [
      caseId,
      citizenIdHash,
      caseType,
      courtName,
      filingData,
      sealed,
    ];

    const nonce = randomBytes(16);
    const ciphertext = cipher.encrypt(legalData, nonce);

    const storeSig = await program.methods
      .storeLegalData(
        ciphertext[0],
        ciphertext[1],
        ciphertext[2],
        ciphertext[3],
        ciphertext[4],
        ciphertext[5]
      )
      .rpc({ commitment: "confirmed" });
    console.log("Store sig is ", storeSig);

    const receiverSecretKey = x25519.utils.randomPrivateKey();
    const receiverPubKey = x25519.getPublicKey(receiverSecretKey);
    const receiverNonce = randomBytes(16);

    const receivedLegalDataEventPromise = awaitEvent("receivedLegalDataEvent");

    const computationOffset = new anchor.BN(randomBytes(8), "hex");

    const queueSig = await program.methods
      .shareLegalData(
        computationOffset,
        Array.from(receiverPubKey),
        new anchor.BN(deserializeLE(receiverNonce).toString()),
        Array.from(senderPublicKey),
        new anchor.BN(deserializeLE(nonce).toString())
      )
      .accountsPartial({
        computationAccount: getComputationAccAddress(
          program.programId,
          computationOffset
        ),
        clusterAccount: arciumEnv.arciumClusterPubkey,
        mxeAccount: getMXEAccAddress(program.programId),
        mempoolAccount: getMempoolAccAddress(program.programId),
        executingPool: getExecutingPoolAccAddress(program.programId),
        compDefAccount: getCompDefAccAddress(
          program.programId,
          Buffer.from(getCompDefAccOffset("share_legal_data")).readUInt32LE()
        ),
        legalData: PublicKey.findProgramAddressSync(
          [Buffer.from("legal_data"), owner.publicKey.toBuffer()],
          program.programId
        )[0],
      })
      .rpc({ commitment: "confirmed" });
    console.log("Queue sig is ", queueSig);

    const finalizeSig = await awaitComputationFinalization(
      provider as anchor.AnchorProvider,
      computationOffset,
      program.programId,
      "confirmed"
    );
    console.log("Finalize sig is ", finalizeSig);

    const receiverSharedSecret = x25519.getSharedSecret(
      receiverSecretKey,
      mxePublicKey
    );
    const receiverCipher = new RescueCipher(receiverSharedSecret);

    const receivedLegalDataEvent = await receivedLegalDataEventPromise;

    // Decrypt all legal data fields
    const decryptedFields = receiverCipher.decrypt(
      [
        receivedLegalDataEvent.caseId,
        receivedLegalDataEvent.citizenIdHash,
        receivedLegalDataEvent.caseType,
        receivedLegalDataEvent.courtName,
        receivedLegalDataEvent.filingData,
        receivedLegalDataEvent.sealed,
      ],
      new Uint8Array(receivedLegalDataEvent.nonce)
    );

    // Verify all fields match the original data
    expect(decryptedFields[0]).to.equal(legalData[0], "Record ID mismatch");
    expect(decryptedFields[1]).to.equal(legalData[1], "Account Hash mismatch");
    expect(decryptedFields[2]).to.equal(legalData[2], "Bank code mismatch");
    expect(decryptedFields[3]).to.equal(legalData[3], "Balance cents mismatch");
    expect(decryptedFields[4]).to.equal(
      legalData[4],
      "Transaction count mismatch"
    );
    expect(decryptedFields[5]).to.equal(
      legalData[5],
      "Last transaction hash mismatch"
    );

    console.log("All legal data fields successfully decrypted and verified");
  });
  it("can store and share contract data confidentially!", async () => {
    const owner = readKpJson(`${os.homedir()}/.config/solana/id.json`);

    const mxePublicKey = await getMXEPublicKeyWithRetry(
      provider as anchor.AnchorProvider,
      program.programId
    );

    console.log("MXE x25519 pubkey is", mxePublicKey);

    console.log("Initializing share contract data computation definition");
    const initSCDSig = await initShareContractDataCompDef(
      program,
      owner,
      false
    );
    console.log(
      "Share contract data computation definition initialized with signature",
      initSCDSig
    );

    const senderPrivateKey = x25519.utils.randomPrivateKey();
    const senderPublicKey = x25519.getPublicKey(senderPrivateKey);
    const sharedSecret = x25519.getSharedSecret(senderPrivateKey, mxePublicKey);
    const cipher = new RescueCipher(sharedSecret);

    const contractId = BigInt(1001);
    const companyHash = BigInt(2002);
    const partnerHash = BigInt(3003);
    const contractType = BigInt(1); // e.g. NDA
    const effectiveDate = BigInt(20240101);
    const expiryDate = BigInt(20250101);

    const contractData = [
      contractId,
      companyHash,
      partnerHash,
      contractType,
      effectiveDate,
      expiryDate,
    ];

    const nonce = randomBytes(16);
    const ciphertext = cipher.encrypt(contractData, nonce);

    const storeSig = await program.methods
      .storeContractData(
        ciphertext[0],
        ciphertext[1],
        ciphertext[2],
        ciphertext[3],
        ciphertext[4],
        ciphertext[5]
      )
      .rpc({ commitment: "confirmed" });
    console.log("Store sig is ", storeSig);

    const receiverSecretKey = x25519.utils.randomPrivateKey();
    const receiverPubKey = x25519.getPublicKey(receiverSecretKey);
    const receiverNonce = randomBytes(16);

    const receivedContractDataEventPromise = awaitEvent(
      "receivedContractDataEvent"
    );

    const computationOffset = new anchor.BN(randomBytes(8), "hex");

    const queueSig = await program.methods
      .shareContractData(
        computationOffset,
        Array.from(receiverPubKey),
        new anchor.BN(deserializeLE(receiverNonce).toString()),
        Array.from(senderPublicKey),
        new anchor.BN(deserializeLE(nonce).toString())
      )
      .accountsPartial({
        computationAccount: getComputationAccAddress(
          program.programId,
          computationOffset
        ),
        clusterAccount: arciumEnv.arciumClusterPubkey,
        mxeAccount: getMXEAccAddress(program.programId),
        mempoolAccount: getMempoolAccAddress(program.programId),
        executingPool: getExecutingPoolAccAddress(program.programId),
        compDefAccount: getCompDefAccAddress(
          program.programId,
          Buffer.from(getCompDefAccOffset("share_contract_data")).readUInt32LE()
        ),
        contractData: PublicKey.findProgramAddressSync(
          [Buffer.from("contract_data"), owner.publicKey.toBuffer()],
          program.programId
        )[0],
      })
      .rpc({ commitment: "confirmed" });
    console.log("Queue sig is ", queueSig);

    const finalizeSig = await awaitComputationFinalization(
      provider as anchor.AnchorProvider,
      computationOffset,
      program.programId,
      "confirmed"
    );
    console.log("Finalize sig is ", finalizeSig);

    const receiverSharedSecret = x25519.getSharedSecret(
      receiverSecretKey,
      mxePublicKey
    );
    const receiverCipher = new RescueCipher(receiverSharedSecret);

    const receivedContractDataEvent = await receivedContractDataEventPromise;

    const decryptedFields = receiverCipher.decrypt(
      [
        receivedContractDataEvent.contractId,
        receivedContractDataEvent.companyHash,
        receivedContractDataEvent.partnerHash,
        receivedContractDataEvent.contractType,
        receivedContractDataEvent.effectiveDate,
        receivedContractDataEvent.expiryDate,
      ],
      new Uint8Array(receivedContractDataEvent.nonce)
    );

    expect(decryptedFields[0]).to.equal(
      contractData[0],
      "Contract ID mismatch"
    );
    expect(decryptedFields[1]).to.equal(
      contractData[1],
      "Company Hash mismatch"
    );
    expect(decryptedFields[2]).to.equal(
      contractData[2],
      "Partner Hash mismatch"
    );
    expect(decryptedFields[3]).to.equal(
      contractData[3],
      "Contract Type mismatch"
    );
    expect(decryptedFields[4]).to.equal(
      contractData[4],
      "Effective Date mismatch"
    );
    expect(decryptedFields[5]).to.equal(
      contractData[5],
      "Expiry Date mismatch"
    );

    console.log("All contract data fields successfully decrypted and verified");
  });

  it("can store and share communication data confidentially!", async () => {
    const owner = readKpJson(`${os.homedir()}/.config/solana/id.json`);

    const mxePublicKey = await getMXEPublicKeyWithRetry(
      provider as anchor.AnchorProvider,
      program.programId
    );

    console.log("MXE x25519 pubkey is", mxePublicKey);

    console.log("Initializing share communication data computation definition");
    const initSComDSig = await initShareCommunicationDataCompDef(
      program,
      owner,
      false
    );
    console.log(
      "Share communication data computation definition initialized with signature",
      initSComDSig
    );

    const senderPrivateKey = x25519.utils.randomPrivateKey();
    const senderPublicKey = x25519.getPublicKey(senderPrivateKey);
    const sharedSecret = x25519.getSharedSecret(senderPrivateKey, mxePublicKey);
    const cipher = new RescueCipher(sharedSecret);

    const messageId = BigInt(111);
    const senderHash = BigInt(222);
    const receiverHash = BigInt(333);
    const timestamp = BigInt(1700000000);
    const messageHash = BigInt(444); // keeping as single bigint for test
    const locationLat = BigInt(555);
    const locationLong = BigInt(666);

    const communicationData = [
      messageId,
      senderHash,
      receiverHash,
      timestamp,
      messageHash,
      locationLat,
      locationLong,
    ];

    const nonce = randomBytes(16);
    const ciphertext = cipher.encrypt(communicationData, nonce);

    const storeSig = await program.methods
      .storeCommunicationData(
        ciphertext[0],
        ciphertext[1],
        ciphertext[2],
        ciphertext[3],
        ciphertext[4],
        ciphertext[5],
        ciphertext[6]
      )
      .rpc({ commitment: "confirmed" });
    console.log("Store sig is ", storeSig);

    const receiverSecretKey = x25519.utils.randomPrivateKey();
    const receiverPubKey = x25519.getPublicKey(receiverSecretKey);
    const receiverNonce = randomBytes(16);

    const receivedCommunicationDataEventPromise = awaitEvent(
      "receivedCommunicationDataEvent"
    );

    const computationOffset = new anchor.BN(randomBytes(8), "hex");

    const queueSig = await program.methods
      .shareCommunicationData(
        computationOffset,
        Array.from(receiverPubKey),
        new anchor.BN(deserializeLE(receiverNonce).toString()),
        Array.from(senderPublicKey),
        new anchor.BN(deserializeLE(nonce).toString())
      )
      .accountsPartial({
        computationAccount: getComputationAccAddress(
          program.programId,
          computationOffset
        ),
        clusterAccount: arciumEnv.arciumClusterPubkey,
        mxeAccount: getMXEAccAddress(program.programId),
        mempoolAccount: getMempoolAccAddress(program.programId),
        executingPool: getExecutingPoolAccAddress(program.programId),
        compDefAccount: getCompDefAccAddress(
          program.programId,
          Buffer.from(
            getCompDefAccOffset("share_communication_data")
          ).readUInt32LE()
        ),
        communicationData: PublicKey.findProgramAddressSync(
          [Buffer.from("communication_data"), owner.publicKey.toBuffer()],
          program.programId
        )[0],
      })
      .rpc({ commitment: "confirmed" });
    console.log("Queue sig is ", queueSig);

    const finalizeSig = await awaitComputationFinalization(
      provider as anchor.AnchorProvider,
      computationOffset,
      program.programId,
      "confirmed"
    );
    console.log("Finalize sig is ", finalizeSig);

    const receiverSharedSecret = x25519.getSharedSecret(
      receiverSecretKey,
      mxePublicKey
    );
    const receiverCipher = new RescueCipher(receiverSharedSecret);

    const receivedCommunicationDataEvent =
      await receivedCommunicationDataEventPromise;

    const decryptedFields = receiverCipher.decrypt(
      [
        receivedCommunicationDataEvent.messageId,
        receivedCommunicationDataEvent.senderHash,
        receivedCommunicationDataEvent.receiverHash,
        receivedCommunicationDataEvent.timestamp,
        receivedCommunicationDataEvent.messageHash,
        receivedCommunicationDataEvent.locationLat,
        receivedCommunicationDataEvent.locationLong,
      ],
      new Uint8Array(receivedCommunicationDataEvent.nonce)
    );

    expect(decryptedFields[0]).to.equal(
      communicationData[0],
      "Message ID mismatch"
    );
    expect(decryptedFields[1]).to.equal(
      communicationData[1],
      "Sender hash mismatch"
    );
    expect(decryptedFields[2]).to.equal(
      communicationData[2],
      "Receiver hash mismatch"
    );
    expect(decryptedFields[3]).to.equal(
      communicationData[3],
      "Timestamp mismatch"
    );
    expect(decryptedFields[4]).to.equal(
      communicationData[4],
      "Message hash mismatch"
    );
    expect(decryptedFields[5]).to.equal(
      communicationData[5],
      "Location lat mismatch"
    );
    expect(decryptedFields[6]).to.equal(
      communicationData[6],
      "Location long mismatch"
    );

    console.log(
      "All communication data fields successfully decrypted and verified"
    );
  });

  async function initShareContractDataCompDef(
    program: Program<ShareSecretData>,
    owner: anchor.web3.Keypair,
    uploadRawCircuit: boolean
  ): Promise<string> {
    const baseSeedCompDefAcc = getArciumAccountBaseSeed(
      "ComputationDefinitionAccount"
    );
    const offset = getCompDefAccOffset("share_contract_data");

    const compDefPDA = PublicKey.findProgramAddressSync(
      [baseSeedCompDefAcc, program.programId.toBuffer(), offset],
      getArciumProgAddress()
    )[0];

    console.log("Comp def pda is ", compDefPDA);

    const sig = await program.methods
      .initShareContractDataCompDef()
      .accounts({
        compDefAccount: compDefPDA,
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(program.programId),
      })
      .signers([owner])
      .rpc({ commitment: "confirmed" });
    console.log("Init share contract data computation definition tx", sig);

    if (uploadRawCircuit) {
      const rawCircuit = fs.readFileSync("build/share_contract_data.arcis");
      await uploadCircuit(
        provider as anchor.AnchorProvider,
        "share_contract_data",
        program.programId,
        rawCircuit,
        true
      );
    } else {
      const finalizeTx = await buildFinalizeCompDefTx(
        provider as anchor.AnchorProvider,
        Buffer.from(offset).readUInt32LE(),
        program.programId
      );
      const latestBlockhash = await provider.connection.getLatestBlockhash();
      finalizeTx.recentBlockhash = latestBlockhash.blockhash;
      finalizeTx.lastValidBlockHeight = latestBlockhash.lastValidBlockHeight;
      finalizeTx.sign(owner);
      await provider.sendAndConfirm(finalizeTx);
    }
    return sig;
  }

  async function initShareCommunicationDataCompDef(
    program: Program<ShareSecretData>,
    owner: anchor.web3.Keypair,
    uploadRawCircuit: boolean
  ): Promise<string> {
    const baseSeedCompDefAcc = getArciumAccountBaseSeed(
      "ComputationDefinitionAccount"
    );
    const offset = getCompDefAccOffset("share_communication_data");

    const compDefPDA = PublicKey.findProgramAddressSync(
      [baseSeedCompDefAcc, program.programId.toBuffer(), offset],
      getArciumProgAddress()
    )[0];

    console.log("Comp def pda is ", compDefPDA);

    const sig = await program.methods
      .initShareCommunicationDataCompDef()
      .accounts({
        compDefAccount: compDefPDA,
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(program.programId),
      })
      .signers([owner])
      .rpc({ commitment: "confirmed" });
    console.log("Init share communication data computation definition tx", sig);

    if (uploadRawCircuit) {
      const rawCircuit = fs.readFileSync(
        "build/share_communication_data.arcis"
      );
      await uploadCircuit(
        provider as anchor.AnchorProvider,
        "share_communication_data",
        program.programId,
        rawCircuit,
        true
      );
    } else {
      const finalizeTx = await buildFinalizeCompDefTx(
        provider as anchor.AnchorProvider,
        Buffer.from(offset).readUInt32LE(),
        program.programId
      );
      const latestBlockhash = await provider.connection.getLatestBlockhash();
      finalizeTx.recentBlockhash = latestBlockhash.blockhash;
      finalizeTx.lastValidBlockHeight = latestBlockhash.lastValidBlockHeight;
      finalizeTx.sign(owner);
      await provider.sendAndConfirm(finalizeTx);
    }
    return sig;
  }

  async function initShareIdentityDataCompDef(
    program: Program<ShareSecretData>,
    owner: anchor.web3.Keypair,
    uploadRawCircuit: boolean
  ): Promise<string> {
    const baseSeedCompDefAcc = getArciumAccountBaseSeed(
      "ComputationDefinitionAccount"
    );
    const offset = getCompDefAccOffset("share_identity_data");

    const compDefPDA = PublicKey.findProgramAddressSync(
      [baseSeedCompDefAcc, program.programId.toBuffer(), offset],
      getArciumProgAddress()
    )[0];

    console.log("Comp def pda is ", compDefPDA);

    const sig = await program.methods
      .initShareIdentityDataCompDef()
      .accounts({
        compDefAccount: compDefPDA,
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(program.programId),
      })
      .signers([owner])
      .rpc({
        commitment: "confirmed",
      });
    console.log(
      "Init share patient data computation definition transaction",
      sig
    );

    if (uploadRawCircuit) {
      const rawCircuit = fs.readFileSync("build/share_identity_data.arcis");

      await uploadCircuit(
        provider as anchor.AnchorProvider,
        "share_identity_data",
        program.programId,
        rawCircuit,
        true
      );
    } else {
      const finalizeTx = await buildFinalizeCompDefTx(
        provider as anchor.AnchorProvider,
        Buffer.from(offset).readUInt32LE(),
        program.programId
      );

      const latestBlockhash = await provider.connection.getLatestBlockhash();
      finalizeTx.recentBlockhash = latestBlockhash.blockhash;
      finalizeTx.lastValidBlockHeight = latestBlockhash.lastValidBlockHeight;

      finalizeTx.sign(owner);

      await provider.sendAndConfirm(finalizeTx);
    }
    return sig;
  }
  async function initShareFinancialDataCompDef(
    program: Program<ShareSecretData>,
    owner: anchor.web3.Keypair,
    uploadRawCircuit: boolean
  ): Promise<string> {
    const baseSeedCompDefAcc = getArciumAccountBaseSeed(
      "ComputationDefinitionAccount"
    );
    const offset = getCompDefAccOffset("share_financial_data");

    const compDefPDA = PublicKey.findProgramAddressSync(
      [baseSeedCompDefAcc, program.programId.toBuffer(), offset],
      getArciumProgAddress()
    )[0];

    console.log("Comp def pda is ", compDefPDA);

    const sig = await program.methods
      .initShareFinancialDataCompDef()
      .accounts({
        compDefAccount: compDefPDA,
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(program.programId),
      })
      .signers([owner])
      .rpc({
        commitment: "confirmed",
      });
    console.log(
      "Init share patient data computation definition transaction",
      sig
    );

    if (uploadRawCircuit) {
      const rawCircuit = fs.readFileSync("build/share_financial_data.arcis");

      await uploadCircuit(
        provider as anchor.AnchorProvider,
        "share_financial_data",
        program.programId,
        rawCircuit,
        true
      );
    } else {
      const finalizeTx = await buildFinalizeCompDefTx(
        provider as anchor.AnchorProvider,
        Buffer.from(offset).readUInt32LE(),
        program.programId
      );

      const latestBlockhash = await provider.connection.getLatestBlockhash();
      finalizeTx.recentBlockhash = latestBlockhash.blockhash;
      finalizeTx.lastValidBlockHeight = latestBlockhash.lastValidBlockHeight;

      finalizeTx.sign(owner);

      await provider.sendAndConfirm(finalizeTx);
    }
    return sig;
  }
  async function initShareLegalDataCompDef(
    program: Program<ShareSecretData>,
    owner: anchor.web3.Keypair,
    uploadRawCircuit: boolean
  ): Promise<string> {
    const baseSeedCompDefAcc = getArciumAccountBaseSeed(
      "ComputationDefinitionAccount"
    );
    const offset = getCompDefAccOffset("share_legal_data");

    const compDefPDA = PublicKey.findProgramAddressSync(
      [baseSeedCompDefAcc, program.programId.toBuffer(), offset],
      getArciumProgAddress()
    )[0];

    console.log("Comp def pda is ", compDefPDA);

    const sig = await program.methods
      .initShareLegalDataCompDef()
      .accounts({
        compDefAccount: compDefPDA,
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(program.programId),
      })
      .signers([owner])
      .rpc({
        commitment: "confirmed",
      });
    console.log(
      "Init share legal data computation definition transaction",
      sig
    );

    if (uploadRawCircuit) {
      const rawCircuit = fs.readFileSync("build/share_legal_data.arcis");

      await uploadCircuit(
        provider as anchor.AnchorProvider,
        "share_legal_data",
        program.programId,
        rawCircuit,
        true
      );
    } else {
      const finalizeTx = await buildFinalizeCompDefTx(
        provider as anchor.AnchorProvider,
        Buffer.from(offset).readUInt32LE(),
        program.programId
      );

      const latestBlockhash = await provider.connection.getLatestBlockhash();
      finalizeTx.recentBlockhash = latestBlockhash.blockhash;
      finalizeTx.lastValidBlockHeight = latestBlockhash.lastValidBlockHeight;

      finalizeTx.sign(owner);

      await provider.sendAndConfirm(finalizeTx);
    }
    return sig;
  }
});

async function getMXEPublicKeyWithRetry(
  provider: anchor.AnchorProvider,
  programId: PublicKey,
  maxRetries: number = 10,
  retryDelayMs: number = 500
): Promise<Uint8Array> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const mxePublicKey = await getMXEPublicKey(provider, programId);
      if (mxePublicKey) {
        return mxePublicKey;
      }
    } catch (error) {
      console.log(`Attempt ${attempt} failed to fetch MXE public key:`, error);
    }

    if (attempt < maxRetries) {
      console.log(
        `Retrying in ${retryDelayMs}ms... (attempt ${attempt}/${maxRetries})`
      );
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  throw new Error(
    `Failed to fetch MXE public key after ${maxRetries} attempts`
  );
}

function readKpJson(path: string): anchor.web3.Keypair {
  const file = fs.readFileSync(path);
  return anchor.web3.Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(file.toString()))
  );
}

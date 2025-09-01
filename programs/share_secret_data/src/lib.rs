pub mod errors;
pub mod instructions;
use anchor_lang::prelude::*;
use arcium_anchor::prelude::*;
use errors::ErrorCode;
use instructions::*;

const COMP_DEF_OFFSET_SHARE_IDENTITY_DATA: u32 = comp_def_offset("share_identity_data");
const COMP_DEF_OFFSET_SHARE_FINANCIAL_DATA: u32 = comp_def_offset("share_financial_data");
const COMP_DEF_OFFSET_SHARE_LEGAL_DATA: u32 = comp_def_offset("share_legal_data");
declare_id!("8ZQbBozrNpeMzSVg7s8zvnYQkf93eguWAgayPVBSnLU8");

#[arcium_program]
pub mod share_secret_data {
    use super::*;
    pub fn store_identity_data(
        ctx: Context<StoreIdentityData>,
        identity_id: [u8; 32],
        dob: [u8; 32],
        nationality_code: [u8; 32],
        govt_id_hash: [u8; 32],
        biometric_hash: [u8; 32],
        auth_level: [u8; 32],
    ) -> Result<()> {
        let identity_data = &mut ctx.accounts.identity_data;
        identity_data.identity_id = identity_id;
        identity_data.dob = dob;
        identity_data.nationality_code = nationality_code;
        identity_data.govt_id_hash = govt_id_hash;
        identity_data.biometric_hash = biometric_hash;
        identity_data.auth_level = auth_level;

        Ok(())
    }
    pub fn store_financial_data(
        ctx: Context<StoreFinancialData>,
        record_id: [u8; 32],
        account_hash: [u8; 32],
        bank_code: [u8; 32],
        balance_cents: [u8; 32],
        transaction_count: [u8; 32],
        last_tx_hash: [u8; 32],
    ) -> Result<()> {
        let financial_data = &mut ctx.accounts.financial_data;
        financial_data.record_id = record_id;
        financial_data.account_hash = account_hash;
        financial_data.bank_code = bank_code;
        financial_data.balance_cents = balance_cents;
        financial_data.transaction_count = transaction_count;
        financial_data.last_tx_hash = last_tx_hash;

        Ok(())
    }
    pub fn store_legal_data(
        ctx: Context<StoreLegalData>,
        case_id: [u8; 32],
        citizen_id_hash: [u8; 32],
        case_type: [u8; 32],
        court_name: [u8; 32],
        filing_data: [u8; 32],
        sealed: [u8; 32],
    ) -> Result<()> {
        let legal_data = &mut ctx.accounts.legal_data;
        legal_data.case_id = case_id;
        legal_data.citizen_id_hash = citizen_id_hash;
        legal_data.case_type = case_type;
        legal_data.court_name = court_name;
        legal_data.filing_data = filing_data;
        legal_data.sealed = sealed;

        Ok(())
    }
    


    pub fn init_share_identity_data_comp_def(
        ctx: Context<InitShareIdentityDataCompDef>,
    ) -> Result<()> {
        init_comp_def(ctx.accounts, true, 0, None, None)?;
        Ok(())
    }
    pub fn init_share_financial_data_comp_def(
        ctx: Context<InitShareFinancialDataCompDef>,
    ) -> Result<()> {
        init_comp_def(ctx.accounts, true, 0, None, None)?;
        Ok(())
    }
    pub fn init_share_legal_data_comp_def(
        ctx: Context<InitShareLegalDataCompDef>,
    ) -> Result<()> {
        init_comp_def(ctx.accounts, true, 0, None, None)?;
        Ok(())
    }

    pub fn share_identity_data(
        ctx: Context<ShareIdentityData>,
        computation_offset: u64,
        receiver: [u8; 32],
        receiver_nonce: u128,
        sender_pub_key: [u8; 32],
        nonce: u128,

        
    )->Result<()>{
        let args = vec![
            Argument::ArcisPubkey(receiver),
            Argument::PlaintextU128(receiver_nonce),
            Argument::ArcisPubkey(sender_pub_key),
            Argument::PlaintextU128(nonce),
            Argument::Account(
                ctx.accounts.identity_data.key(),
                8,
                IdentityData::INIT_SPACE as u32,
            ),
        ];
        queue_computation(ctx.accounts, computation_offset, args, vec![], None)?;
        Ok(())
    }
    pub fn share_financial_data(
        ctx: Context<ShareFinancialData>,
        computation_offset: u64,
        receiver: [u8; 32],
        receiver_nonce: u128,
        sender_pub_key: [u8; 32],
        nonce: u128,

        
    )->Result<()>{
        let args = vec![
            Argument::ArcisPubkey(receiver),
            Argument::PlaintextU128(receiver_nonce),
            Argument::ArcisPubkey(sender_pub_key),
            Argument::PlaintextU128(nonce),
            Argument::Account(
                ctx.accounts.financial_data.key(),
                8,
                FinancialData::INIT_SPACE as u32,
            ),
        ];
        queue_computation(ctx.accounts, computation_offset, args, vec![], None)?;
        Ok(())
        }

    pub fn share_legal_data(
         ctx: Context<ShareLegalData>,
        computation_offset: u64,
        receiver: [u8; 32],
        receiver_nonce: u128,
        sender_pub_key: [u8; 32],
        nonce: u128,
    )->Result<()>{
        let args = vec![
            Argument::ArcisPubkey(receiver),
            Argument::PlaintextU128(receiver_nonce),
            Argument::ArcisPubkey(sender_pub_key),
            Argument::PlaintextU128(nonce),
            Argument::Account(
                ctx.accounts.legal_data.key(),
                8,
                LegalData::INIT_SPACE as u32,
            ),
        ];
        queue_computation(ctx.accounts, computation_offset, args, vec![], None)?;
        Ok(())
    }
    #[arcium_callback(encrypted_ix = "share_identity_data")]
    pub fn share_identity_data_callback(
        ctx: Context<ShareIdentityDataCallback>,
        output: ComputationOutputs<ShareIdentityDataOutput>,
    ) -> Result<()> {
        let o = match output {
            ComputationOutputs::Success(ShareIdentityDataOutput { field_0 }) => field_0,
            _ => return Err(ErrorCode::AbortedComputation.into()),
        };

        emit!(ReceivedIdentityDataEvent {
            nonce: o.nonce.to_le_bytes(),
            identity_id: o.ciphertexts[0],
            dob: o.ciphertexts[1],
            nationality_code: o.ciphertexts[2],
            govt_id_hash: o.ciphertexts[3],
            biometric_hash: o.ciphertexts[4],
            auth_level: o.ciphertexts[5],
        });
        Ok(())
    }
    #[arcium_callback(encrypted_ix = "share_financial_data")]
    pub fn share_financial_data_callback(
        ctx: Context<ShareFinancialDataCallback>,
        output: ComputationOutputs<ShareFinancialDataOutput>,
    ) -> Result<()> {
        let o = match output {
            ComputationOutputs::Success(ShareFinancialDataOutput { field_0 }) => field_0,
            _ => return Err(ErrorCode::AbortedComputation.into()),
        };

        emit!(ReceivedFinancialDataEvent {
            nonce: o.nonce.to_le_bytes(),
            record_id: o.ciphertexts[0],
            account_hash: o.ciphertexts[1],
            bank_code: o.ciphertexts[2],
            balance_cents: o.ciphertexts[3],
            transaction_count: o.ciphertexts[4],
            last_tx_hash: o.ciphertexts[5],
        });
        Ok(())
    }
    #[arcium_callback(encrypted_ix = "share_legal_data")]
    pub fn share_legal_data_callback(
        ctx: Context<ShareLegalDataCallback>,
        output: ComputationOutputs<ShareLegalDataOutput>,
    ) -> Result<()> {
        let o = match output {
            ComputationOutputs::Success(ShareLegalDataOutput { field_0 }) => field_0,
            _ => return Err(ErrorCode::AbortedComputation.into()),
        };

        emit!(ReceivedLegalDataEvent {
            nonce: o.nonce.to_le_bytes(),
            case_id: o.ciphertexts[0],
            citizen_id_hash: o.ciphertexts[1],
            case_type: o.ciphertexts[2],
            court_name: o.ciphertexts[3],
            filing_data: o.ciphertexts[4],
            sealed: o.ciphertexts[5],
        });
        Ok(())
    }
}











#[queue_computation_accounts("share_financial_data", payer)]
#[derive(Accounts)]
#[instruction(computation_offset: u64)]
pub struct ShareFinancialData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Account<'info, MXEAccount>,
    #[account(
        mut,
        address = derive_mempool_pda!()
    )]
    /// CHECK: mempool_account, checked by the arcium program.
    pub mempool_account: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_execpool_pda!()
    )]
    /// CHECK: executing_pool, checked by the arcium program.
    pub executing_pool: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_comp_pda!(computation_offset)
    )]
    /// CHECK: computation_account, checked by the arcium program.
    pub computation_account: UncheckedAccount<'info>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_FINANCIAL_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(
        mut,
        address = derive_cluster_pda!(mxe_account)
    )]
    pub cluster_account: Account<'info, Cluster>,
    #[account(
        mut,
        address = ARCIUM_FEE_POOL_ACCOUNT_ADDRESS,
    )]
    pub pool_account: Account<'info, FeePool>,
    #[account(
        address = ARCIUM_CLOCK_ACCOUNT_ADDRESS,
    )]
    pub clock_account: Account<'info, ClockAccount>,
    pub system_program: Program<'info, System>,
    pub arcium_program: Program<'info, Arcium>,
    pub financial_data: Account<'info, FinancialData>,
}


#[callback_accounts("share_financial_data", payer)]
#[derive(Accounts)]
pub struct ShareFinancialDataCallback<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub arcium_program: Program<'info, Arcium>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_FINANCIAL_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(address = ::anchor_lang::solana_program::sysvar::instructions::ID)]
    /// CHECK: instructions_sysvar, checked by the account constraint
    pub instructions_sysvar: AccountInfo<'info>,
}



#[init_computation_definition_accounts("share_financial_data", payer)]
#[derive(Accounts)]
pub struct InitShareFinancialDataCompDef<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Box<Account<'info, MXEAccount>>,
    #[account(mut)]
    /// CHECK: comp_def_account, checked by arcium program.
    /// Can't check it here as it's not initialized yet.
    pub comp_def_account: UncheckedAccount<'info>,
    pub arcium_program: Program<'info, Arcium>,
    pub system_program: Program<'info, System>,
}







#[queue_computation_accounts("share_identity_data", payer)]
#[derive(Accounts)]
#[instruction(computation_offset: u64)]
pub struct ShareIdentityData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Account<'info, MXEAccount>,
    #[account(
        mut,
        address = derive_mempool_pda!()
    )]
    /// CHECK: mempool_account, checked by the arcium program.
    pub mempool_account: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_execpool_pda!()
    )]
    /// CHECK: executing_pool, checked by the arcium program.
    pub executing_pool: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_comp_pda!(computation_offset)
    )]
    /// CHECK: computation_account, checked by the arcium program.
    pub computation_account: UncheckedAccount<'info>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_IDENTITY_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(
        mut,
        address = derive_cluster_pda!(mxe_account)
    )]
    pub cluster_account: Account<'info, Cluster>,
    #[account(
        mut,
        address = ARCIUM_FEE_POOL_ACCOUNT_ADDRESS,
    )]
    pub pool_account: Account<'info, FeePool>,
    #[account(
        address = ARCIUM_CLOCK_ACCOUNT_ADDRESS,
    )]
    pub clock_account: Account<'info, ClockAccount>,
    pub system_program: Program<'info, System>,
    pub arcium_program: Program<'info, Arcium>,
    pub identity_data: Account<'info, IdentityData>,
}
#[callback_accounts("share_identity_data", payer)]
#[derive(Accounts)]
pub struct ShareIdentityDataCallback<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub arcium_program: Program<'info, Arcium>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_IDENTITY_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(address = ::anchor_lang::solana_program::sysvar::instructions::ID)]
    /// CHECK: instructions_sysvar, checked by the account constraint
    pub instructions_sysvar: AccountInfo<'info>,
}
#[init_computation_definition_accounts("share_identity_data", payer)]
#[derive(Accounts)]
pub struct InitShareIdentityDataCompDef<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Box<Account<'info, MXEAccount>>,
    #[account(mut)]
    /// CHECK: comp_def_account, checked by arcium program.
    /// Can't check it here as it's not initialized yet.
    pub comp_def_account: UncheckedAccount<'info>,
    pub arcium_program: Program<'info, Arcium>,
    pub system_program: Program<'info, System>,
}

#[queue_computation_accounts("share_legal_data", payer)]
#[derive(Accounts)]
#[instruction(computation_offset: u64)]
pub struct ShareLegalData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Account<'info, MXEAccount>,
    
    #[account(
        mut,
        address = derive_mempool_pda!()
    )]
    /// CHECK: mempool_account, checked by the arcium program.
    pub mempool_account: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_execpool_pda!()
    )]
    /// CHECK: executing_pool, checked by the arcium program.
    pub executing_pool: UncheckedAccount<'info>,
    #[account(
        mut,
        address = derive_comp_pda!(computation_offset)
    )]
    /// CHECK: computation_account, checked by the arcium program.
    pub computation_account: UncheckedAccount<'info>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_LEGAL_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(
        mut,
        address = derive_cluster_pda!(mxe_account)
    )]
    pub cluster_account: Account<'info, Cluster>,
    #[account(
        mut,
        address = ARCIUM_FEE_POOL_ACCOUNT_ADDRESS,
    )]
    pub pool_account: Account<'info, FeePool>,
    #[account(
        address = ARCIUM_CLOCK_ACCOUNT_ADDRESS,
    )]
    pub clock_account: Account<'info, ClockAccount>,
    pub system_program: Program<'info, System>,
    pub arcium_program: Program<'info, Arcium>,
    pub legal_data: Account<'info, LegalData>,
}
#[callback_accounts("share_legal_data", payer)]
#[derive(Accounts)]
pub struct ShareLegalDataCallback<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub arcium_program: Program<'info, Arcium>,
    #[account(
        address = derive_comp_def_pda!(COMP_DEF_OFFSET_SHARE_LEGAL_DATA)
    )]
    pub comp_def_account: Account<'info, ComputationDefinitionAccount>,
    #[account(address = ::anchor_lang::solana_program::sysvar::instructions::ID)]
    /// CHECK: instructions_sysvar, checked by the account constraint
    pub instructions_sysvar: AccountInfo<'info>,
}
#[init_computation_definition_accounts("share_legal_data", payer)]
#[derive(Accounts)]
pub struct InitShareLegalDataCompDef<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        address = derive_mxe_pda!()
    )]
    pub mxe_account: Box<Account<'info, MXEAccount>>,
    #[account(mut)]
    /// CHECK: comp_def_account, checked by arcium program.
    /// Can't check it here as it's not initialized yet.
    pub comp_def_account: UncheckedAccount<'info>,
    pub arcium_program: Program<'info, Arcium>,
    pub system_program: Program<'info, System>,
}
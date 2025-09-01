use anchor_lang::{prelude::*, solana_program::sysvar};
use arcium_anchor::prelude::*;
use arcium_client::idl::arcium::ID_CONST;
use crate::{
    errors::ErrorCode,
    COMP_DEF_OFFSET_SHARE_FINANCIAL_DATA
};



#[account]
#[derive(InitSpace)]
pub struct FinancialData {
     pub record_id: [u8; 32],
    pub account_hash: [u8; 32],
    pub bank_code: [u8; 32],
    pub balance_cents: [u8; 32],
    pub transaction_count: [u8; 32],
    pub last_tx_hash: [u8; 32],
}
#[event]
pub struct ReceivedFinancialDataEvent {
    pub nonce: [u8; 16],
    pub record_id: [u8; 32],
    pub account_hash: [u8; 32],
    pub bank_code: [u8; 32],
    pub balance_cents: [u8; 32],
    pub transaction_count: [u8; 32],
    pub last_tx_hash: [u8; 32],
}
#[derive(Accounts)]
pub struct StoreFinancialData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
    #[account(
        init,
        payer = payer,
        space = 8 + FinancialData::INIT_SPACE,
        seeds = [b"financial_data", payer.key().as_ref()],
        bump,
    )]
    pub financial_data: Account<'info, FinancialData>,
}
use anchor_lang::{prelude::*, solana_program::sysvar};
use arcium_anchor::prelude::*;
use arcium_client::idl::arcium::ID_CONST;
use crate::{
    errors::ErrorCode,
    COMP_DEF_OFFSET_SHARE_LEGAL_DATA
};
#[derive(Accounts)]
pub struct StoreLegalData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
    #[account(
        init,
        payer = payer,
        space = 8 + LegalData::INIT_SPACE,
        seeds = [b"legal_data", payer.key().as_ref()],
        bump,
    )]
    pub legal_data: Account<'info, LegalData>,
}
#[account]
#[derive(InitSpace)]
pub struct LegalData {
    /// Encrypted unique case identifier
    pub case_id: [u8; 32],
    /// Encrypted citizen ID hash
    pub citizen_id_hash: [u8; 32],
    /// Encrypted case type
    pub case_type: [u8; 32],
    /// Encrypted court name
    pub court_name: [u8; 32],
    /// Encrypted filing data
    pub filing_data: [u8; 32],
    /// Encrypted sealed status
    pub sealed: [u8; 32],
}


#[event]
pub struct ReceivedLegalDataEvent {
    pub nonce: [u8; 16],
    pub case_id: [u8; 32],
    pub citizen_id_hash: [u8; 32],
    pub case_type: [u8; 32],
    pub court_name: [u8; 32],
    pub filing_data: [u8; 32],
    pub sealed: [u8; 32],
}
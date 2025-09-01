use anchor_lang::{prelude::*, solana_program::sysvar};
use arcium_anchor::prelude::*;
use arcium_client::idl::arcium::ID_CONST;
use crate::{
    errors::ErrorCode,
    COMP_DEF_OFFSET_SHARE_IDENTITY_DATA
};
#[derive(Accounts)]
pub struct StoreIdentityData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
    #[account(
        init,
        payer = payer,
        space = 8 + IdentityData::INIT_SPACE,
        seeds = [b"identity_data", payer.key().as_ref()],
        bump,
    )]
    pub identity_data: Account<'info, IdentityData>,
}
#[account]
#[derive(InitSpace)]
pub struct IdentityData {
    /// Encrypted unique identity identifier
    pub identity_id: [u8; 32],
    /// Encrypted date of birth
    pub dob: [u8; 32],
    /// Encrypted nationality code
    pub nationality_code: [u8; 32],
    /// Encrypted government ID hash
    pub govt_id_hash: [u8; 32],
    /// Encrypted biometric hash
    pub biometric_hash: [u8; 32],
    /// Encrypted authorization level
    pub auth_level: [u8; 32],
}


#[event]
pub struct ReceivedIdentityDataEvent {
    pub nonce: [u8; 16],
    pub identity_id: [u8; 32],
    pub dob: [u8; 32],
    pub nationality_code: [u8; 32],
    pub govt_id_hash: [u8; 32],
    pub biometric_hash: [u8; 32],
    pub auth_level: [u8; 32],
}
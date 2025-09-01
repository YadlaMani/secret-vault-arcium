use anchor_lang::{prelude::*, solana_program::sysvar};
use arcium_anchor::prelude::*;
use arcium_client::idl::arcium::ID_CONST;
use crate::{
    errors::ErrorCode,
    COMP_DEF_OFFSET_SHARE_CONTRACT_DATA,
};

#[account]
#[derive(InitSpace)]
pub struct ContractData {
    pub contract_id: [u8; 32],
    pub company_hash: [u8; 32],
    pub partner_hash: [u8; 32],
    pub contract_type: [u8; 32],    
    pub effective_date: [u8; 32],  
    pub expiry_date: [u8; 32],       
}

#[event]
pub struct ReceivedContractDataEvent {
    pub nonce: [u8; 16],
    pub contract_id: [u8; 32],
    pub company_hash: [u8; 32],
    pub partner_hash: [u8; 32],
    pub contract_type: [u8; 32],
    pub effective_date: [u8; 32],
    pub expiry_date: [u8; 32],
}

#[derive(Accounts)]
pub struct StoreContractData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
    #[account(
        init,
        payer = payer,
        space = 8 + ContractData::INIT_SPACE,
        seeds = [b"contract_data", payer.key().as_ref()],
        bump,
    )]
    pub contract_data: Account<'info, ContractData>,
}

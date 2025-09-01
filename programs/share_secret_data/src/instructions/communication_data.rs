use anchor_lang::{prelude::*, solana_program::sysvar};
use arcium_anchor::prelude::*;
use arcium_client::idl::arcium::ID_CONST;
use crate::{
    errors::ErrorCode,
    COMP_DEF_OFFSET_SHARE_COMMUNICATION_DATA,
};

#[account]
#[derive(InitSpace)]
pub struct CommunicationData {
    pub message_id: [u8; 32],
    pub sender_hash: [u8; 32],
    pub receiver_hash: [u8; 32],
    pub timestamp: [u8; 32],       
    pub message_hash: [u8; 32],    
    pub location_lat: [u8; 32],    
    pub location_long: [u8; 32],  
}

#[event]
pub struct ReceivedCommunicationDataEvent {
    pub nonce: [u8; 16],
    pub message_id: [u8; 32],
    pub sender_hash: [u8; 32],
    pub receiver_hash: [u8; 32],
    pub timestamp: [u8; 32],
    pub message_hash: [u8; 32],
    pub location_lat: [u8; 32],
    pub location_long: [u8; 32],
}

#[derive(Accounts)]
pub struct StoreCommunicationData<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    pub system_program: Program<'info, System>,

    #[account(
        init,
        payer = payer,
        space = 8 + CommunicationData::INIT_SPACE,
        seeds = [b"communication_data", payer.key().as_ref()],
        bump,
    )]
    pub communication_data: Account<'info, CommunicationData>,
}

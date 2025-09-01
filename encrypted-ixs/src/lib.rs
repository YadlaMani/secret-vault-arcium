use arcis_imports::*;

#[encrypted]
mod circuits {
    use arcis_imports::*;
    pub struct IdentityData {
        pub identity_id: u64,
        pub dob: u8,
        pub nationality_code: u8,
        pub govt_id_hash: u64,
        pub biometric_hash: u64,
        pub auth_level:u8,
    }
    pub struct FinancialData{
        pub record_id:u64,
        pub account_hash:u64,
        pub bank_code:u8,
        pub balance_cents:u64,
        pub transaction_count:u32,
        pub last_tx_hash:u64,
    }

    pub struct LegalData{
        pub case_id:u64,
        pub citizen_id_hash:u64,
        pub case_type:u8,
        pub court_name:u64,
        pub filing_data:u64,
        pub sealed:bool,
    }
    pub struct ContractData {
        pub contract_id: u64,
        pub company_hash: u64,      
        pub partner_hash: u64,      
        pub contract_type: u8,     
        pub effective_date: u32,    
        pub expiry_date: u32,      
    }
    pub struct CommunicationData {
        pub message_id: u64,
        pub sender_hash: u64,
        pub receiver_hash: u64,
        pub timestamp: u32,
        pub message_hash: u64,
        pub location_lat: u32,
        pub location_long: u32,
    }

    #[instruction]
    pub fn share_identity_data(
        receiver: Shared,
        input_ctxt: Enc<Shared, IdentityData>,
    ) -> Enc<Shared, IdentityData> {
        let input = input_ctxt.to_arcis();
        receiver.from_arcis(input)
    }
    #[instruction]
    pub fn share_financial_data(
        receiver: Shared,
        input_ctxt: Enc<Shared, FinancialData>,
    ) -> Enc<Shared, FinancialData> {
        let input = input_ctxt.to_arcis();
        receiver.from_arcis(input)
    }
    #[instruction]
    pub fn share_legal_data(
        receiver: Shared,
        input_ctxt: Enc<Shared, LegalData>,
    ) -> Enc<Shared, LegalData> {
        let input = input_ctxt.to_arcis();
        receiver.from_arcis(input)
    }
    #[instruction]
    pub fn share_contract_data(
        receiver: Shared,
        input_ctxt: Enc<Shared, ContractData>,
    ) -> Enc<Shared, ContractData> {
        let input = input_ctxt.to_arcis();
        receiver.from_arcis(input)
    }
    #[instruction]
    pub fn share_communication_data(
        receiver: Shared,
        input_ctxt: Enc<Shared, CommunicationData>,
    ) -> Enc<Shared, CommunicationData> {
        let input = input_ctxt.to_arcis();
        receiver.from_arcis(input)
    }

}

"use strict";
// ============================================================
// types/index.ts — Definições de tipos e interfaces do sistema
// ============================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserStep = void 0;
/**
 * Etapas do fluxo de conversa de anamnese.
 * Cada valor representa o estado atual da sessão do usuário.
 * Ordem alinhada às seções da ficha_correta.pdf (Dycom):
 * 1. Sintomas e Dor | 2. Histórico Odontológico e Médico |
 * 3. Aparelhos, Próteses e Implantes | 4. Informações Importantes
 * para o Exame | Observações e Declaração.
 */
var UserStep;
(function (UserStep) {
    UserStep["START"] = "START";
    // Dados pessoais / profissional solicitante
    UserStep["AWAITING_NAME"] = "AWAITING_NAME";
    UserStep["AWAITING_DOB"] = "AWAITING_DOB";
    UserStep["AWAITING_DENTIST"] = "AWAITING_DENTIST";
    // 1. Sintomas e Dor
    UserStep["AWAITING_PAIN"] = "AWAITING_PAIN";
    UserStep["AWAITING_PAIN_INTENSITY"] = "AWAITING_PAIN_INTENSITY";
    UserStep["AWAITING_PAIN_LOCATION"] = "AWAITING_PAIN_LOCATION";
    UserStep["AWAITING_TOOTH_SENSITIVITY"] = "AWAITING_TOOTH_SENSITIVITY";
    UserStep["AWAITING_JOINT_SOUNDS"] = "AWAITING_JOINT_SOUNDS";
    // 2. Histórico Odontológico e Médico
    UserStep["AWAITING_ROOT_CANAL"] = "AWAITING_ROOT_CANAL";
    UserStep["AWAITING_EXTRACTION"] = "AWAITING_EXTRACTION";
    UserStep["AWAITING_TRAUMA"] = "AWAITING_TRAUMA";
    UserStep["AWAITING_FACIAL_SURGERY"] = "AWAITING_FACIAL_SURGERY";
    UserStep["AWAITING_RADIOTHERAPY"] = "AWAITING_RADIOTHERAPY";
    UserStep["AWAITING_BONE_MEDICATION"] = "AWAITING_BONE_MEDICATION";
    UserStep["AWAITING_MEDICATIONS"] = "AWAITING_MEDICATIONS";
    UserStep["AWAITING_ALLERGIES"] = "AWAITING_ALLERGIES";
    UserStep["AWAITING_ALLERGIES_DETAILS"] = "AWAITING_ALLERGIES_DETAILS";
    // 3. Aparelhos, Próteses e Implantes
    UserStep["AWAITING_ORTHODONTIC_APPLIANCE"] = "AWAITING_ORTHODONTIC_APPLIANCE";
    UserStep["AWAITING_DENTURE"] = "AWAITING_DENTURE";
    UserStep["AWAITING_IMPLANTS"] = "AWAITING_IMPLANTS";
    UserStep["AWAITING_CROWNS"] = "AWAITING_CROWNS";
    UserStep["AWAITING_METAL_PLATES"] = "AWAITING_METAL_PLATES";
    // 4. Informações Importantes para o Exame
    UserStep["AWAITING_PREGNANCY"] = "AWAITING_PREGNANCY";
    UserStep["AWAITING_GAG_REFLEX"] = "AWAITING_GAG_REFLEX";
    UserStep["AWAITING_MOUTH_OPENING"] = "AWAITING_MOUTH_OPENING";
    UserStep["AWAITING_IMMOBILITY"] = "AWAITING_IMMOBILITY";
    UserStep["AWAITING_TREMORS"] = "AWAITING_TREMORS";
    UserStep["AWAITING_CLAUSTROPHOBIA"] = "AWAITING_CLAUSTROPHOBIA";
    UserStep["AWAITING_LOCOMOTION"] = "AWAITING_LOCOMOTION";
    UserStep["AWAITING_SPECIAL_NEEDS"] = "AWAITING_SPECIAL_NEEDS";
    UserStep["AWAITING_OTHER_INFO"] = "AWAITING_OTHER_INFO";
    // Observações finais e encerramento
    UserStep["AWAITING_CLINICAL_NOTES"] = "AWAITING_CLINICAL_NOTES";
    UserStep["AWAITING_AGREEMENT"] = "AWAITING_AGREEMENT";
    UserStep["DONE"] = "DONE";
})(UserStep || (exports.UserStep = UserStep = {}));
//# sourceMappingURL=index.js.map
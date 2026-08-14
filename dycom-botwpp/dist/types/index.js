"use strict";
// ============================================================
// types/index.ts — Definições de tipos e interfaces do sistema
// ============================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserStep = void 0;
/**
 * Etapas do fluxo de conversa de anamnese.
 * Cada valor representa o estado atual da sessão do usuário.
 */
var UserStep;
(function (UserStep) {
    /** Estado inicial: usuário enviou a primeira mensagem */
    UserStep["START"] = "START";
    /** Aguardando o usuário informar o nome completo */
    UserStep["AWAITING_NAME"] = "AWAITING_NAME";
    /** Aguardando o usuário informar a data de nascimento / idade */
    UserStep["AWAITING_AGE"] = "AWAITING_AGE";
    /** Aguardando o usuário descrever seus sintomas / queixa principal */
    UserStep["AWAITING_SYMPTOMS"] = "AWAITING_SYMPTOMS";
    /** Aguardando o usuário informar histórico de doenças, alergias e medicamentos */
    UserStep["AWAITING_HISTORY"] = "AWAITING_HISTORY";
    /** Fluxo concluído — sessão será encerrada após o processamento */
    UserStep["DONE"] = "DONE";
})(UserStep || (exports.UserStep = UserStep = {}));
//# sourceMappingURL=index.js.map
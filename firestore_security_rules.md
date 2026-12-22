rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null && request.auth.token.email != null;
    }

    function emailLower() {
      return request.auth.token.email.lower();
    }

    function isAdminEmail() {
      return isSignedIn() && (
        emailLower() == 'salaodaluguaiba@gmail.com' ||
        emailLower() == 'loukco.2@gmail.com'
      );
    }

    function isAuthorizedStaff() {
      return isSignedIn() && (
        isAdminEmail() ||
        exists(/databases/$(database)/documents/usuarios_autorizados/$(emailLower()))
      );
    }

    // Dados principais do salão: apenas usuários autorizados podem ler/escrever
    match /salao_da_lu/{docId} {
      allow read, write: if isAuthorizedStaff();
    }

    // Lista de e-mails da equipe: apenas admins podem gerenciar; staff pode ler o próprio doc
    match /usuarios_autorizados/{userEmail} {
      allow read: if isAdminEmail() || (isSignedIn() && emailLower() == userEmail);
      allow write: if isAdminEmail();
    }
  }
}
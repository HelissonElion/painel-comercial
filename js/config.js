/* Configuração pública do Firebase.
   Estes valores identificam o projeto e não são senhas: a proteção dos dados
   está nas regras do Firestore (firestore.rules). */
export const firebaseConfig = {
  apiKey: 'AIzaSyC0hP7ELnEh0eHZd2VN64yTgYc4CbDF9Y4',
  authDomain: 'painel-comercial-dfi.firebaseapp.com',
  projectId: 'painel-comercial-dfi',
  appId: '1:719702147096:web:850e05953eac488e86c36d'
};

/* Administrador do sistema. Precisa ser igual ao e-mail em firestore.rules. */
export const ADMIN_EMAIL = 'supervisor@dfimoveis.com.br';

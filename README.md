# Frota Motos

Sistema para oficina acompanhar motos de frotas: serviços, check-ins de revisão (500 / 1000 / 1500 km), garantia por km e por dias, revisão preventiva a cada 10.000 km e histórico com valores. O cliente da frota entra e só consulta as motos dele.

- **App:** https://jeancassiano19751975-arch.github.io/frota-motos/
- **Banco e login:** Firebase, projeto `frota-motos-bb6f9` (Firestore em São Paulo + login por e-mail/senha)
- **Tipo:** PWA. Dá pra instalar no celular e no PC ("Adicionar à tela inicial" / "Instalar app").

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O app inteiro (telas + regras de revisão) |
| `firebase-config.js` | Configuração do app web do Firebase |
| `firestore.rules` | Regras de segurança do banco (cópia do que está publicado no console) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Coisas de PWA (instalar e abrir sem internet) |

## Quem acessa o quê

| Quem | Como entra | O que pode |
|---|---|---|
| **Oficina** | Conta criada no console do Firebase + liberada na coleção `oficina` | Tudo: frotas, motos, serviços, check-ins, ajustes |
| **Cliente da frota** | Cria a própria conta no app com o **código da frota** | Só vê a frota dele, sem alterar nada |

## Liberar uma conta da oficina

1. Firebase → **Authentication → Usuários → Adicionar usuário**: e-mail e senha do mecânico.
2. Copie o **UID** do usuário criado.
3. Firebase → **Firestore → Dados → Iniciar coleção** `oficina` → ID do documento = **o UID** → um campo qualquer, ex. `nome: "Jean"`.
4. Pronto: essa pessoa entra no app como oficina.

(Se alguém entrar com uma conta sem liberação, o app mostra o UID dela na tela, é só seguir o passo 3.)

## Cadastrar um cliente

1. No app (oficina) → **Frotas → Nova frota** (CPF/CNPJ, nome, WhatsApp).
2. O app gera um **código** de 6 letras. Passe esse código pro cliente.
3. O cliente abre o app → **Sou cliente, criar conta** → nome, e-mail, senha e o código.

## Coleções do Firestore

- `config/geral`: ajustes de revisão (check-ins, garantias, preventiva, tolerância)
- `frotas`: nome, CPF/CNPJ, WhatsApp, código
- `codigos/{CÓDIGO}`: aponta o código para a frota
- `motos`: placa, modelo, frota, preventiva ligada, km de cadastro
- `servs`: serviços com check-ins dentro (`cks`), valor e garantia
- `users`: contas de clientes · `oficina`: contas da oficina

## Próximos passos

- Notificação push no celular (precisa do plano Blaze do Firebase para o agendador; o custo nesse volume costuma ser zero, mas pede cartão)
- Foto do painel no check-in
- Editar registro
- Preventiva também por tempo (km **ou** dias)

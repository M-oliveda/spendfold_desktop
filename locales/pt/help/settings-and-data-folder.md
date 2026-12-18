Abra as **Configurações** pela barra lateral, pelo menu Arquivo ou com Ctrl+, (⌘, no Mac).

## Para todos

- **Aparência**: o idioma e o tema. Eles valem para o aplicativo todo, inclusive a tela de entrada. Você também pode mudá-los pelo menu Exibir.
- **Senha**: altere sua própria senha.
- **Pasta de dados**: onde ficam seus dados. **Abrir pasta de dados** a mostra no seu gerenciador de arquivos.

## Para administradores

As configurações do aplicativo valem para todas as contas:

- **Moeda**: a moeda de todos os valores. Ela só pode mudar enquanto não houver despesas, porque os valores são guardados na menor unidade dela.
- **Título dos relatórios**: impresso no topo de cada impressão e PDF.
- **Bloquear após inatividade**: ligado ou desligado, de 1 a 120 minutos.
- **Procurar atualizações ao iniciar**: pergunta ao GitHub se existe uma versão mais nova. Não envia nenhum dado sobre você e passa a valer na próxima vez que o Spendfold abrir.

Escolha **Salvar configurações** para aplicá-las. Os backups também ficam aqui; consulte [Backup](help:backup).

## A pasta de dados

A pasta de dados é `Documentos/Spendfold`. Ela contém:

- `spendfold.db`: seus dados criptografados e os anexos.
- `keyring.json`: as chaves protegidas que os abrem. Os dois arquivos são necessários; um sem o outro não abre.
- `preferences.json`: idioma, tema e tamanho da janela.
- `logs`: registros técnicos que nunca contêm senhas, valores ou observações. O menu Ajuda os abre.

Não edite, mova nem renomeie esses arquivos com o Spendfold aberto. Para levar seus dados para outro computador, use um [backup](help:backup).

## Atualizações

No Windows e no Linux (AppImage), o Spendfold baixa as novas versões em segundo plano e as instala quando você concorda. No macOS e com o pacote .deb do Linux, ele avisa que existe uma nova versão e leva à página de download.

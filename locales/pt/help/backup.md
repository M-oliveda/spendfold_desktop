Um backup é um único arquivo com todos os seus registros, anexos e contas, ainda criptografados. O Spendfold não faz backups sozinho, então exporte um com frequência e guarde cópias em outro lugar que não seja este computador, como um disco externo.

Só administradores podem exportar e importar backups, em **Configurações → Backup**.

## Exportar

1. Escolha **Exportar backup…**.
2. Escolha onde salvar o arquivo. O nome é parecido com `Spendfold-backup-2026-12-31.spendfold`.
3. Espere o Spendfold avisar que o backup foi salvo. Com muitos dados e anexos, pode demorar um pouco.

O backup só abre com uma senha ou a chave de recuperação que valiam quando ele foi feito. Um backup precisa ter menos de 4 GiB.

## Importar

Importar **substitui todos os dados atuais** pelos do backup: registros, anexos e contas.

1. Escolha **Importar backup…** e selecione o arquivo `.spendfold`.
2. O Spendfold o verifica e mostra quando foi feito, por qual versão e o tamanho.
3. Digite o nome de usuário e a senha de um **administrador ativo do backup**, como eram quando ele foi feito.
4. Escolha **Substituir os dados pelo backup**.

O Spendfold verifica o backup inteiro antes de mexer nos seus dados. Se algo falhar, ele coloca seus dados anteriores de volta e nada muda. Depois de uma importação, o Spendfold se bloqueia; entre com uma conta do backup.

Os arquivos substituídos ficam na pasta de dados com nomes terminados em `.previous` até a próxima importação. Não exclua nem renomeie os arquivos dessa pasta, a menos que saiba o que está fazendo.

## Quando uma importação é recusada

A mensagem mostra um código: [SPF-5001](help:error-codes/SPF-5001) (não é um backup), [SPF-5002](help:error-codes/SPF-5002) (danificado), [SPF-5003](help:error-codes/SPF-5003) (feito por uma versão mais nova) ou [SPF-5008](help:error-codes/SPF-5008) (não é um administrador do backup). Consulte [Códigos de erro](help:error-codes) para saber o que fazer.

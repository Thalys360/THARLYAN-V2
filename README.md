## Versão visual

Esta versão inclui home redesenhada, navegação visual por categorias, seção 'Por que escolher', explicações detalhadas dos serviços e tratamento específico de grids para banners, telas e estruturas menores.

# Tharlyan Divulgações e Sonorização — Site Supabase

Este ZIP já está conectado ao projeto Supabase informado.

## Já configurado no código

- Project URL: `https://octzppouqfimovjlacvh.supabase.co`
- Bucket público: `eventos`
- UID autorizado como administrador: `b65c49af-eb14-4912-9686-2b257ef2335a`
- Publishable key configurada no frontend
- WhatsApp: (84) 99996-5877
- Instagram: @tharlyan_divulgacoes_

A senha NÃO fica no código. O login é feito pelo Supabase Auth.

## O que o site faz

### Site público
- apresentação da empresa;
- serviços;
- portfólio por evento;
- filtros por categoria e serviço;
- fotos e vídeos;
- legendas, datas, cidade/local e serviços;
- WhatsApp e Instagram.

### Painel administrativo (`admin.html`)
- login por e-mail + senha;
- recuperação de senha por e-mail;
- criar, editar e excluir eventos;
- publicar/ocultar;
- marcar evento como destaque;
- título, data, local, categoria e descrição;
- selecionar serviços;
- upload de foto/vídeo para Supabase Storage;
- adicionar mídia por URL;
- editar legenda;
- mudar a ordem;
- escolher uma foto enviada como capa;
- bloqueio no frontend para aceitar somente o UID administrador.

## Antes de publicar: confira o Storage

No Supabase > Storage > Policies, o bucket `eventos` deve ser PUBLIC para leitura.

Para as policies de escrita, use Target role `authenticated` e a condição:

```sql
bucket_id = 'eventos'
AND auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid
```

Veja `STORAGE-SEGURANCA.md`.

## Publicar no GitHub Pages

1. Extraia este ZIP.
2. Envie TODOS os arquivos e pastas para a raiz do repositório.
3. GitHub > repositório > Settings > Pages.
4. Em Build and deployment escolha `Deploy from a branch`.
5. Branch `main`, pasta `/ (root)`.
6. Salve e aguarde o endereço do GitHub Pages.

## MUITO IMPORTANTE para "Esqueci minha senha"

Depois que o GitHub Pages fornecer a URL final do site:

1. Supabase > Authentication > URL Configuration.
2. Em **Site URL**, coloque a URL principal do site.
3. Em **Redirect URLs**, adicione a URL completa do painel, por exemplo:
   `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/admin.html`
4. Salve.

Sem isso, o Supabase pode bloquear o redirecionamento do e-mail de recuperação.

## Limite dos vídeos

O painel bloqueia arquivos acima de 50 MB para evitar erro no plano gratuito atual. Para vídeos maiores, comprima o arquivo antes de enviar.

## Arquivos principais

- `index.html` — site público
- `admin.html` — painel
- `supabase-config.js` — conexão com Supabase
- `app.js` — portfólio público
- `admin.js` — painel, Auth, banco e Storage
- `supabase-setup.sql` — cópia da estrutura SQL
- `STORAGE-SEGURANCA.md` — regras recomendadas do bucket

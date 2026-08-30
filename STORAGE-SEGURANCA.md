# Segurança do bucket `eventos`

O bucket deve continuar **PUBLIC** para que visitantes possam visualizar fotos e vídeos.

Para INSERT / UPDATE / DELETE / SELECT usados pelo painel, as policies devem estar com:

- Target role: `authenticated`
- e a condição deve restringir ao administrador:

```sql
bucket_id = 'eventos'
AND auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid
```

Se ainda existir alguma policy antiga aplicada a `public`, apague-a.

Como este projeto Supabase já possui outros usuários, também é recomendado que as policies de escrita não usem somente `bucket_id = 'eventos'`; mantenha a verificação do UID acima.

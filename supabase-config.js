// Configuração pública do Supabase.
// A publishable key pode ficar no frontend. NÃO use secret/service_role aqui.
export const supabaseConfig = {
  url: "https://octzppouqfimovjlacvh.supabase.co",
  publishableKey: "sb_publishable_7Sx6lULDzmfwebsn4mOqHQ_QPnudzrv",
  bucket: "eventos",
  adminUid: "b65c49af-eb14-4912-9686-2b257ef2335a"
};

export const isSupabaseConfigured =
  supabaseConfig.url.startsWith("https://") &&
  supabaseConfig.publishableKey.startsWith("sb_publishable_");

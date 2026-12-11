/* =========================================================
   CONFIGURACIÓN DE SUPABASE
   ---------------------------------------------------------
   Supabase → Project Settings → API Keys:
     - SUPABASE_URL: https://<ID-del-proyecto>.supabase.co
     - SUPABASE_ANON_KEY: la "Publishable key" (sb_publishable_...)
       o, en "Legacy API Keys", la "anon public" (eyJ...).

   ⚠️ NUNCA pongas aquí la "Secret key" (sb_secret_...) ni la
   "service_role": esas dan control total de la base de datos
   y Supabase las bloquea en el navegador.

   Si los dos valores quedan vacíos, el menú se muestra en
   MODO DEMO con productos de prueba.
   ========================================================= */

const SUPABASE_URL = "https://qehiptfifufvlkqisezr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_gM18_FIQ3ntbqfkcCZG5zw_94QnfWth";

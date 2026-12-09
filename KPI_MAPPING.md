# KPI_MAPPING — da dove arriva ogni numero

Graph API **v26.0** (verificata sul changelog ufficiale Meta il 9 dic 2026; configurabile con `META_GRAPH_VERSION`).
Tutti i valori monetari sono nella valuta dell'account (assunta EUR) e formattati all'italiana (`€ 282,52`, `32.114`, `4,46%`).

**Periodo precedente** = intervallo di pari durata che termina il giorno prima dell'inizio del periodo scelto
(es. 30 nov–6 dic ⇒ confronto con 23–29 nov). Variazione % = `(corrente − precedente) / |precedente| × 100`; sotto lo 0,5% è "stabile";
se il precedente è 0 mostra "nuovo". Il **colore** dipende dal significato: *verde = favorevole, rosso = sfavorevole, grigio = neutro*.

## Meta Ads  — `GET /{act_id}/insights` (`level=ad`, `time_increment=1`, `time_range`)
Campi richiesti: `date_start, campaign_id/name, objective, adset_id/name, ad_id/name, spend, impressions, clicks, inline_link_clicks, actions, action_values`.
Le righe giornaliere per inserzione sono la base: campagne e gruppi di inserzioni si ottengono **sommando** (spesa, impressioni, click, acquisti sono additivi).
Copertura e frequenza **non sono additive**: si chiedono a parte sul periodo intero (`level=account|campaign|adset`, campi `reach, frequency`).

| KPI | Campo / endpoint Meta | Formula | Buono se | Confronto |
|---|---|---|---|---|
| Spesa | `spend` | Σ spend | neutro | vs periodo precedente |
| Copertura | `reach` (periodo intero, non sommato) | reach del periodo | ↑ | vs precedente (reach del periodo precedente) |
| Impressioni | `impressions` | Σ impressions | ↑ | idem |
| Frequenza | `reach` + `impressions` | impressions / reach | neutro | idem |
| Click | `clicks` (tutti i click, come nel report di esempio) | Σ clicks | ↑ | idem |
| CTR | `clicks`, `impressions` | clicks / impressions × 100 | ↑ | idem |
| CPC | `spend`, `clicks` | spend / clicks | **↓** (un aumento è rosso) | idem |
| CPM | `spend`, `impressions` | spend / impressions × 1000 | **↓** | idem |
| Acquisti | `actions[]` | **un solo** action_type, in priorità: `purchase` → `omni_purchase` → `offsite_conversion.fb_pixel_purchase` → `onsite_web_purchase` → `onsite_web_app_purchase` → `web_in_store_purchase` (mai la somma, per non contare due volte) | ↑ | idem |
| Valore acquisti | `action_values[]` (stesso `action_type` degli acquisti) | Σ value | ↑ | idem |
| CPA | `spend`, acquisti | spend / acquisti (solo se acquisti > 0, altrimenti "—") | **↓** | idem |
| ROAS | `spend`, valore acquisti | valore acquisti / spend (solo se valore > 0, altrimenti "—": mai "0,0x" finto) | ↑ | idem |
| N. campagne / gruppi / inserzioni | righe distinte per `campaign_id`, `adset_id`, `ad_id` con attività nel periodo | conteggio distinto, mostrati **separati** | — | — |
| Top 3 inserzioni | aggregazione per `ad_id` + miniatura da `GET /?ids=…&fields=creative.thumbnail_width(480).thumbnail_height(480){thumbnail_url,image_url}` | ordinate per valore acquisti (se ci sono acquisti) altrimenti per click | — | — |
| Miglior CPC | per `ad_id` | min CPC tra inserzioni con ≥ 20 click | — | — |
| Costo per follower | campagne con obiettivo follower/profilo: `objective` ∈ {`PAGE_LIKES`,`OUTCOME_FOLLOWERS`,…} oppure `optimization_goal` degli adset (`GET /{act}/adsets?fields=campaign_id,optimization_goal`) ∈ {`PROFILE_VISIT`,`PAGE_LIKES`,`PROFILE_AND_PAGE_ENGAGEMENT`,…}; follower da `actions[action_type=follow]` | spesa di quelle campagne / follower attribuiti. **Mostrato solo se esiste una campagna di quel tipo** | ↓ | — |
| Andamento impressioni | stesse righe giornaliere | finestre consecutive da 7 giorni, 8 punti, l'ultimo termina a fine periodo; asse Y e valori sui punti | — | — |
| Andamento 4 settimane (CPC/CTR/CPM) | idem | ultime 4 finestre da 7 giorni; variazione = ultima vs prima | per KPI | — |

Account pubblicitari selezionabili: `GET /me/adaccounts?fields=id,account_id,name,account_status,currency,business{name}`.

## Instagram organico (Instagram API con Facebook Login)
Metriche valide oggi: `impressions` è **deprecata** (v22+, aprile 2025) → si usa `views`. Insight account con `metric_type=total_value`, finestre max 30 giorni.

| KPI | Endpoint / metrica | Formula | Confronto |
|---|---|---|---|
| Visualizzazioni | `GET /{ig-id}/insights?metric=views&period=day&metric_type=total_value` | totale nel periodo (somma finestre da 30 gg) | vs precedente |
| Copertura account | `metric=reach` | totale; con periodi > 30 giorni **non disponibile** (non additiva) | vs precedente |
| Interazioni | `metric=total_interactions` | totale | vs precedente |
| Account coinvolti | `metric=accounts_engaged` | totale | vs precedente |
| Tap link profilo | `metric=profile_links_taps` | totale | vs precedente |
| Nuovi follower | `metric=follows_and_unfollows&breakdown=follow_type` (`FOLLOWER`) | totale | vs precedente |
| Follower inizio/fine periodo | `GET /{ig-id}?fields=followers_count` + `metric=follower_count&period=day` (variazione netta giornaliera, solo ultimi 30 giorni) + snapshot giornalieri in cache | fine = followers_count − Σ variazioni dopo il periodo; inizio = fine − Σ variazioni nel periodo. Se non ricostruibile → "Dato non disponibile" | — |
| Reel / Post statici | `GET /{ig-id}/media?fields=id,media_type,media_product_type,timestamp,permalink,thumbnail_url` filtrato per data (`REELS` vs `FEED`; le storie sono escluse) + `GET /{media-id}/insights?metric=reach,saved,total_interactions,views` | conteggio e somma di salvati / interazioni / copertura per tipo | vs precedente (conteggio) |

**Regola d'oro:** un dato che Meta non restituisce (permessi mancanti, account non collegato, < 100 follower, metrica non supportata)
è mostrato come **"Dato non disponibile"** con il motivo — mai come 0.

Permessi del token (System User): `ads_read`, `business_management`, `pages_show_list`, `instagram_basic`, `instagram_manage_insights`.

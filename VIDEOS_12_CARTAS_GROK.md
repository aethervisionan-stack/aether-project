# VIDEOS_12_CARTAS_GROK — Pacote de produção (12 vídeos)

**Escopo:** exatamente **12** vídeos (1 carta representante por arquétipo). Não expandir para 36.
**Produto:** quiz medieval — pré-desbloqueio **nunca** nomeia o arquétipo em falado, legenda, título ou descrição de preview. Framing: **essa carta**.
**CTA obrigatória (falado + legenda, final exato):** `Descubra se você tira essa carta no quiz link da bio`
**Typo corrigido (Criador):** `Descubra se você você tira` → `Descubra se você tira...`
**Não altera** InfinitePay / lock de resultado / segurança de desbloqueio.

## Pipeline

| Item | Path |
|---|---|
| Spec | `VIDEOS_12_CARTAS_GROK.md` (este arquivo) |
| Assembly | `scripts/generate-tiktok-videos-12-cartas-grok.py` |
| Altair TTS | `scripts/cursor_altair_tts.py` |
| Cartas (visual) | `public/images/archetypes/*.jpg` |
| BGM landing | `public/audio/dark-and-darker-lobby.mp3` |
| Saída renders | `C:\Users\Next\Desktop\projeto quiz medieval\editados\videos-12-cartas-grok` |
| VO drops | `C:\Users\Next\Desktop\projeto quiz medieval\editados\videos-12-cartas-grok\vo` (`NN-slug.mp3` / `.wav`) |
| Originais | `editado/` — **não tocar** |

## Locução Grok / Altair (global)

Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

Se Cursor TTS falhar: grave/exporte o texto falado completo em `C:\Users\Next\Desktop\projeto quiz medieval\editados\videos-12-cartas-grok\vo/NN-slug.mp3` e rode o assembly com `--vo-dir`.

## Status batch

Batch local: **12/12 READY** (Altair via Cursor TTS + ffmpeg). WAITING_ON_GROK_AUDIO: nenhum.

## 01 — inocente

### Metadados internos (produção — NÃO publicar)

- **slug:** `01-inocente`
- **arquétipo (interno):** `inocente` · O Inocente
- **carta36:** `02` · range 01–03 · *O Erguer Depois da Queda* · situação: Depois de uma queda feia
- **asset visual:** `inocente.jpg`
- **arquivo saída:** `01-inocente-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta ainda acredita — e você também?
- **description:** Tem uma força quieta que recusa endurecer. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Mesmo depois de ver muita coisa dar errado, existe uma parte sua que se recusa a endurecer por dentro. Você ainda confia na intenção limpa, enxerga saída onde os outros já desistiram e guarda uma força silenciosa para recomeçar sem carregar veneno no peito. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Mesmo depois de ver muita coisa dar errado,
2. existe uma parte sua que se recusa a endurecer por dentro.
3. Você ainda confia na intenção limpa,
4. enxerga saída onde os outros já desistiram
5. e guarda uma força silenciosa para recomeçar
6. sem carregar veneno no peito.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `inocente.jpg` (mapa carta `02`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 02 — cara-comum

### Metadados internos (produção — NÃO publicar)

- **slug:** `02-cara-comum`
- **arquétipo (interno):** `pessoa_comum` · O Cara Comum / Órfão
- **carta36:** `04` · range 04–06 · *A Frase Óbvia que Desinfla o Ego* · situação: Quando alguém chega se achando demais
- **asset visual:** `pessoa_comum.jpg`
- **arquivo saída:** `02-cara-comum-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta lê gente de verdade
- **description:** Sem máscara, sem teatro. A verdade simples que cria laço. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Você não se impressiona com máscaras, títulos ou gente que fala bonito para parecer maior. Seu dom está em ler as pessoas pelo que elas realmente são, falar a verdade simples que ninguém tem coragem de dizer e criar laço real onde tudo parecia frio. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Você não se impressiona com máscaras,
2. títulos ou gente que fala bonito para parecer maior.
3. Seu dom está em ler as pessoas pelo que elas realmente são,
4. falar a verdade simples que ninguém tem coragem de dizer
5. e criar laço real onde tudo parecia frio.
6. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `pessoa_comum.jpg` (mapa carta `04`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 03 — heroi

### Metadados internos (produção — NÃO publicar)

- **slug:** `03-heroi`
- **arquétipo (interno):** `heroi` · O Herói
- **carta36:** `07` · range 07–09 · *O Passo à Frente na Bronca* · situação: Quando todo mundo trava diante do problema
- **asset visual:** `heroi.jpg`
- **arquivo saída:** `03-heroi-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta não assiste de longe
- **description:** Quando aperta, o passo fica mais firme. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Quando o destino aperta e todo mundo recua procurando desculpa, algo antigo acorda dentro de você e te empurra para a linha de frente. Você não nasceu para assistir de longe: quanto maior o peso da prova, mais firme fica o seu passo. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Quando o destino aperta
2. e todo mundo recua procurando desculpa,
3. algo antigo acorda dentro de você
4. e te empurra para a linha de frente.
5. Você não nasceu para assistir de longe:
6. quanto maior o peso da prova,
7. mais firme fica o seu passo.
8. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `heroi.jpg` (mapa carta `07`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 04 — cuidador

### Metadados internos (produção — NÃO publicar)

- **slug:** `04-cuidador`
- **arquétipo (interno):** `cuidador` · O Cuidador
- **carta36:** `10` · range 10–12 · *Quem Chega Perto sem Sermão* · situação: Quando alguém desaba de cansaço
- **asset visual:** `cuidador.jpg`
- **arquivo saída:** `04-cuidador-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta vira abrigo na tempestade
- **description:** Quem segura a barra — e esquece de si. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Você sente o peso invisível que os outros carregam mesmo quando ninguém abre a boca. Sua presença funciona como abrigo em tempo de tempestade — você sustenta, protege e segura a barra de quem está por perto, muitas vezes esquecendo de olhar para si. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Você sente o peso invisível que os outros carregam
2. mesmo quando ninguém abre a boca.
3. Sua presença funciona como abrigo em tempo de tempestade —
4. você sustenta, protege e segura a barra
5. de quem está por perto,
6. muitas vezes esquecendo de olhar para si.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `cuidador.jpg` (mapa carta `10`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 05 — explorador

### Metadados internos (produção — NÃO publicar)

- **slug:** `05-explorador`
- **arquétipo (interno):** `explorador` · O Explorador
- **carta36:** `13` · range 13–15 · *A Porta que Ninguém Via* · situação: Quando o ambiente fica fechado e repetitivo
- **asset visual:** `explorador.jpg`
- **arquivo saída:** `05-explorador-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta sente quando é hora de partir
- **description:** Rotina não prende alma inquieta. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Nenhuma prisão disfarçada de rotina consegue segurar você por muito tempo. Existe uma inquietação dentro do seu caminho que te chama sempre para além do muro — quando o lugar fica pequeno demais para a sua alma, você sente antes de todo mundo que é hora de partir. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Nenhuma prisão disfarçada de rotina
2. consegue segurar você por muito tempo.
3. Existe uma inquietação dentro do seu caminho
4. que te chama sempre para além do muro —
5. quando o lugar fica pequeno demais para a sua alma,
6. você sente antes de todo mundo que é hora de partir.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `explorador.jpg` (mapa carta `13`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 06 — rebelde

### Metadados internos (produção — NÃO publicar)

- **slug:** `06-rebelde`
- **arquétipo (interno):** `rebelde` · O Rebelde
- **carta36:** `16` · range 16–18 · *Quem Questiona a Trava de Frente* · situação: Quando uma regra absurda trava todo mundo
- **asset visual:** `rebelde.jpg`
- **arquivo saída:** `06-rebelde-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta quebra o que já morreu por dentro
- **description:** Correntes invisíveis não passam por você. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Você enxerga as correntes invisíveis que os outros aceitam como normais. Enquanto a maioria abaixa a cabeça para manter a paz falsa, sua natureza não deixa você engolir o que é injusto — você veio para quebrar o que já morreu por dentro. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Você enxerga as correntes invisíveis
2. que os outros aceitam como normais.
3. Enquanto a maioria abaixa a cabeça para manter a paz falsa,
4. sua natureza não deixa você engolir o que é injusto —
5. você veio para quebrar o que já morreu por dentro.
6. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `rebelde.jpg` (mapa carta `16`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 07 — amante

### Metadados internos (produção — NÃO publicar)

- **slug:** `07-amante`
- **arquétipo (interno):** `amante` · O Amante
- **carta36:** `19` · range 19–21 · *Quem Coloca Alma na Sala Fria* · situação: Num clima frio, mecânico ou distante
- **asset visual:** `amante.jpg`
- **arquivo saída:** `07-amante-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta não vive no raso
- **description:** Entrega inteira. Marca funda. Alma onde estava frio. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Você não sabe atravessar a vida no raso: tudo o que toca você de verdade deixa marca funda. Sua força está na entrega inteira, na sensibilidade que capta o que ninguém vê e na capacidade de dar alma ao que parecia frio e sem vida. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Você não sabe atravessar a vida no raso:
2. tudo o que toca você de verdade deixa marca funda.
3. Sua força está na entrega inteira,
4. na sensibilidade que capta o que ninguém vê
5. e na capacidade de dar alma
6. ao que parecia frio e sem vida.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `amante.jpg` (mapa carta `19`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 08 — criador

### Metadados internos (produção — NÃO publicar)

- **slug:** `08-criador`
- **arquétipo (interno):** `criador` · O Criador
- **carta36:** `22` · range 22–24 · *A Ideia Tirada do Zero* · situação: Diante de uma folha em branco ou falta de ideia
- **asset visual:** `criador.jpg`
- **arquivo saída:** `08-criador-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta tira do invisível a sua marca
- **description:** Onde outros veem vazio, você vê forma. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Dentro da sua mente nada fica parado por muito tempo: você enxerga formas, caminhos e obras onde os outros só veem vazio. Seu chamado não é repetir o que já existe, mas tirar do invisível algo que carregue a sua própria marca. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Dentro da sua mente nada fica parado por muito tempo:
2. você enxerga formas, caminhos e obras
3. onde os outros só veem vazio.
4. Seu chamado não é repetir o que já existe,
5. mas tirar do invisível algo
6. que carregue a sua própria marca.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `criador.jpg` (mapa carta `22`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 09 — bobo-da-corte

### Metadados internos (produção — NÃO publicar)

- **slug:** `09-bobo-da-corte`
- **arquétipo (interno):** `bobo_da_corte` · O Bobo da Corte
- **carta36:** `25` · range 25–27 · *A Sacada que Quebra o Gelo* · situação: Num clima pesado de tensão e cara feia
- **asset visual:** `bobo_da_corte.jpg`
- **arquivo saída:** `09-bobo-da-corte-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta lê a sala inteira
- **description:** Leveza na superfície. Lucidez por baixo. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Você desarma os momentos mais pesados com uma palavra certa e enxerga o teatro escondido por trás de quem se leva sério demais. Quem olha de fora acha que é só leveza, mas por trás do seu olhar existe uma lucidez rápida que lê a sala inteira. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Você desarma os momentos mais pesados com uma palavra certa
2. e enxerga o teatro escondido
3. por trás de quem se leva sério demais.
4. Quem olha de fora acha que é só leveza,
5. mas por trás do seu olhar existe uma lucidez rápida
6. que lê a sala inteira.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `bobo_da_corte.jpg` (mapa carta `25`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 10 — sabio

### Metadados internos (produção — NÃO publicar)

- **slug:** `10-sabio`
- **arquétipo (interno):** `sabio` · O Sábio
- **carta36:** `28` · range 28–30 · *Quem Junta os Fatos com Calma* · situação: No meio de achismo e confusão geral
- **asset visual:** `sabio.jpg`
- **arquivo saída:** `10-sabio-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta enxerga o fio oculto
- **description:** Um passo atrás. O padrão aparece. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Enquanto o mundo corre no barulho e reage no impulso, você dá um passo atrás e enxerga o fio oculto que liga cada acontecimento. Sua força mora no silêncio que observa, entende o padrão antes dos outros e revela o que estava escondido à vista de todos. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Enquanto o mundo corre no barulho e reage no impulso,
2. você dá um passo atrás
3. e enxerga o fio oculto que liga cada acontecimento.
4. Sua força mora no silêncio que observa,
5. entende o padrão antes dos outros
6. e revela o que estava escondido à vista de todos.
7. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `sabio.jpg` (mapa carta `28`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 11 — mago

### Metadados internos (produção — NÃO publicar)

- **slug:** `11-mago`
- **arquétipo (interno):** `mago` · O Mago
- **carta36:** `31` · range 31–33 · *A Brecha que Vira o Rumo* · situação: Quando o jogo parece virado contra todo mundo
- **asset visual:** `mago.jpg`
- **arquivo saída:** `11-mago-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta acha a brecha que vira o jogo
- **description:** Fim de linha? Tem brecha. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Onde os outros enxergam fim de linha, você percebe a brecha exata para virar o jogo. Você tem o olhar de quem lê o momento certo, junta peças que pareciam perdidas e transforma cenários travados em um novo começo. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Onde os outros enxergam fim de linha,
2. você percebe a brecha exata para virar o jogo.
3. Você tem o olhar de quem lê o momento certo,
4. junta peças que pareciam perdidas
5. e transforma cenários travados em um novo começo.
6. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `mago.jpg` (mapa carta `31`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## 12 — governante

### Metadados internos (produção — NÃO publicar)

- **slug:** `12-governante`
- **arquétipo (interno):** `governante` · O Governante
- **carta36:** `34` · range 34–36 · *Quem Assume o Leme e Ordena* · situação: Num ambiente bagunçado e sem comando
- **asset visual:** `governante.jpg`
- **arquivo saída:** `12-governante-essa-carta.mp4`
- **status:** `READY` (Altair VO + MP4 em editados/)

### Preview (público — sem nome de arquétipo)

- **title:** Essa carta assume o leme no caos
- **description:** Ordem procura suas mãos. Palavra até o fim. Descubra se você tira essa carta no quiz — link da bio.

### Falado completo (VO)

> Quando o caos se espalha e ninguém sabe para onde ir, a ordem naturalmente procura as suas mãos. Você carrega o pulso firme de quem assume o leme, coloca cada peça no lugar e sustenta o peso da própria palavra até o fim. Descubra se você tira essa carta no quiz link da bio

### Segmentos de legenda (ordem; timing proporcional à VO)

1. Quando o caos se espalha e ninguém sabe para onde ir,
2. a ordem naturalmente procura as suas mãos.
3. Você carrega o pulso firme de quem assume o leme,
4. coloca cada peça no lugar
5. e sustenta o peso da própria palavra até o fim.
6. `Descubra se você tira essa carta no quiz link da bio`

### Instruções de locução (Grok)

- Usar o texto falado completo acima, sem editar a CTA final.
- Carta visual de referência: `governante.jpg` (mapa carta `34`).
- Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). Fale como quem revela 'essa carta' — segunda pessoa, proximidade. Termine a locução exatamente com a CTA: «Descubra se você tira essa carta no quiz link da bio». Sem acrescentar palavras depois.

## Checklist de montagem

1. Gerar 12 VOs Altair **ou** dropar `.mp3/.wav` em `vo/`.
2. `python scripts/generate-tiktok-videos-12-cartas-grok.py --tts altair`
3. Confirmar 12 MP4 em `editados/videos-12-cartas-grok/`.
4. Ouvir CTA final em cada um (texto exato).
5. Grep visual: nenhum nome de arquétipo em tela.


# Meadowlark Farm

Um joguinho de fazenda 3D aconchegante, numa ilha — em **um único arquivo HTML**.

*[Read in English](README.md) · [Lee en español](README.es.md)*

Abra o `index.html` em qualquer navegador moderno. Sem instalação, sem internet, sem arquivos
externos: todos os modelos, ícones, texturas, sons e músicas são gerados por código.

![A ilha num dia de festa, com um balão passando](docs/img/island.jpg)

![Tela de título](docs/img/title.jpg)

| | |
| --- | --- |
| ![A fazenda no verão](docs/img/farm.jpg) | ![Fim de tarde no outono](docs/img/autumn.jpg) |
| ![Inverno](docs/img/winter.jpg) | ![O farol à noite](docs/img/lighthouse.jpg) |
| ![O Mercado em português](docs/img/mercado.jpg) | ![Pescaria no píer](docs/img/fishing.jpg) |
| ![O almanaque](docs/img/almanac.jpg) | ![Monte seu fazendeiro](docs/img/look.jpg) |
| ![Decorando](docs/img/decor.jpg) | ![A cozinha da casa](docs/img/kitchen.jpg) |
| ![Três fazendas](docs/img/slots.jpg) | ![Conquistas](docs/img/achievements.jpg) |
| ![O minimapa](docs/img/minimap.jpg) | ![A ilha num dia de festa](docs/img/island.jpg) |
| ![O álbum de fotos](docs/img/album.jpg) | ![A cozinha da casa](docs/img/kitchen.jpg) |
| ![A praça da ilha](docs/img/square.jpg) | ![O farol à noite](docs/img/lighthouse.jpg) |

## Como jogar

| Para | Faça assim |
| --- | --- |
| Cultivar | **Clique num canteiro.** O fazendeiro ara, planta, rega ou colhe — o que o canteiro precisar. **Arraste pelos canteiros** para enfileirar uma fileira inteira. |
| Andar | `W` `A` `S` `D` / setas, ou clique em qualquer lugar |
| Cultivar pelo teclado | Segure `Espaço` enquanto anda |
| Fazer a plantação inteira de uma vez | **Colher tudo** (`G`) · **Regar tudo** (`V`) |
| Escolher semente / ferramenta | Clique na barra ou aperte `1`–`8` · `9` irrigador · `0` pá |
| Câmera | Arraste para olhar ao redor · role para dar zoom · `Q` / `E` para girar |
| Mercado · almanaque | `B` · `J` |
| Modo foto | `C` — voe com a câmera, escolha hora, estação, clima e um filtro, salve um PNG ou guarde no álbum |
| Menu · som · esconder a interface · minimapa | `Esc` · `M` · `H` · `N` |
| Ouvir a previsão · todos os controles | clique no relógio · `F1` |
| Salvar agora · todos os controles numa folha | `Ctrl`/`Cmd`+`S` · `F1` |

As plantas só crescem em terra molhada. Encha o regador no **poço** ou no **lago**; chuva e neve
regam tudo de graça. Venda no **Mercado**, compre sementes, animais e melhorias, atenda os pedidos
dos vizinhos e durma na casa depois das 19h. Siga os 28 objetivos no canto superior esquerdo — uma
seta dourada mostra aonde cada um quer que você vá — até erguer a **Cotovia Dourada**.

O jogo foi feito para mouse, teclado e toque. O idioma segue o do navegador (inglês, português do Brasil ou
espanhol) e pode ser trocado na tela de título; `?lang=pt` força o português.

## O que tem no jogo

**Fazenda**
- 8 plantas com 4 fases de crescimento cada (duas rebrotam), 6 lotes de terra para comprar (96 canteiros)
- Irrigadores, três regadores, botas velozes, estufas para o inverno
- Um mural da comunidade que reconstrói a praça em três etapas, cada uma com um benefício para a ilha
- Pontos de viagem que ligam o galinheiro e o pasto quando a fazenda cresce
- Lino, o ajudante, que colhe, rega e replanta para você quando der para contratá-lo, e Seu Nogueira,
  o lenhador, que empilha lenha perto do celeiro
- Um farol para construir quando a fazenda estiver rica, com um facho de luz que varre a noite
- Galinhas, vacas e ovelhas soltas nos cercados, um pomar e o cachorro Biscoito

**Uma ilha viva**
- Quatro estações que repintam a ilha inteira — flores na primavera, folhas douradas e vermelhas no
  outono, neve e lago congelado no inverno — e dão a cada planta sua época favorita
- Um relatório ao acordar, com os números de ontem e o tempo dos próximos dias
- Uma festa de aniversário da fazenda uma vez por ano, com presente e fogos
- Uma festa no segundo dia de cada estação, com preços especiais e fogos à noite
- Sombras de nuvens passando devagar pela ilha, dia e noite, chuva e arco-íris, tempestades de verão, neve, vaga-lumes, borboletas, gaivotas,
  folhas caindo, vento na grama

**O que fazer**
- Três oficinas — o moinho, a cozinha da casa e o celeiro — com 13 receitas: farinha, pão, bolo de
  cenoura, queijo, geleia, torta de abóbora, moqueca…
- Um torneio de pesca no segundo dia do verão, com relógio, adversários e prêmio em moedas
- Praia: conchas, estrelas-do-mar e de vez em quando uma mensagem na garrafa aparecem toda manhã
- Pescaria no píer e no lago: 11 espécies (lambari, tilápia, tucunaré, dourado…) que dependem da
  hora, da estação e do clima, com um minijogo de segurar e soltar
- Mercado com venda, sementes, animais, melhorias e pedidos dos vizinhos — que chegam pelo píer, se
  vestem conforme o tempo e esperam ao lado da barraca com o que querem num balão (troque os pedidos
  que não der para atender; um deles deixa sementes na sua porta se a fazenda ficar sem nada)
- 28 objetivos com uma seta para guiar, 15 níveis, 24 conquistas e um almanaque que registra tudo o
  que você plantou, produziu e pescou, com uma página de números da fazenda

**Do seu jeito**
- Dê nome à fazenda e monte o fazendeiro (pele, cabelo, penteado, chapéu, camisa, macacão)
- Decore: bancos, postes de luz, vasos de flores, cerquinhas, um anão de jardim… coloque em qualquer
  lugar da ilha e recolha de novo recebendo as moedas de volta
- Modo foto com câmera livre, qualquer hora, estação e clima, lente e filtros de cor
- Configurações de idioma, volume do som e da música, qualidade gráfica, tremor da câmera, alto
  contraste e padrões para daltonismo
- Salvamento automático no `localStorage` em **três espaços de fazenda**, e códigos de jogo salvo para copiar para outro aparelho
  (ou guardar, quando o navegador se recusa a armazenar)

**Por baixo do capô**
- Clique para andar com busca de caminho, fila de tarefas, suporte a toque, interface responsiva
- Efeitos sonoros procedurais, trilha sonora generativa e ambientação (WebAudio)
- Qualidade gráfica que se adapta à taxa de quadros

## O que foi e o que não foi testado

Tudo isso foi feito e testado dentro de um sandbox sem placa de vídeo: Chromium sem interface,
renderizando WebGL por software. Os testes automáticos abrem o jogo, exercitam todos os sistemas e
um robô joga os 28 objetivos até o fim; as imagens desta página saíram dessa mesma versão.

Não foi testado, porque o sandbox não permite: a taxa de quadros em placas de vídeo de verdade,
Firefox e Safari, aparelhos com tela de toque de verdade e como o som soa (só foi confirmado que
ele roda sem erros). Se algo estiver estranho nesses casos, o código é pequeno e legível — veja
abaixo.

## Desenvolvimento

```bash
npm install
npm run build          # empacota src/ → index.html (minificado)
npm run dev            # reconstrói a cada mudança (sem minificar)
npm run serve          # serve a pasta em http://localhost:5173
npm run lint           # eslint
npm test               # testes unitários
npm run test:browser   # abre o jogo no Chromium sem interface (precisa de: npx playwright install chromium)
npm run test:input     # o mesmo, com mouse e teclado de verdade
npm run bot            # um robô joga o jogo inteiro e informa quando cada objetivo foi concluído
```

[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) (em inglês) tem o mapa do código, as convenções e as
ferramentas; [`CHANGELOG.md`](CHANGELOG.md) lista o que mudou desde a primeira versão;
[`docs/WORKLOG.md`](docs/WORKLOG.md) é o registro, com horários, da primeira sessão; [`docs/SESSION-2.md`](docs/SESSION-2.md) registra a segunda, em que cada mudança passou por um pull request.

## Créditos

Feito com [three.js](https://threejs.org) (MIT). Fonte da interface: Fredoka (SIL Open Font
License, veja `assets/FONT-LICENSE.txt`). Todo o resto — código, modelos, sons — foi escrito por
um agente prestativo da Arena.ai.

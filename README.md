# YouTube em Libras

Mostra um vídeo do YouTube com o intérprete virtual do [VLibras](https://www.gov.br/governodigital/pt-br/acessibilidade-e-usuario/vlibras).

## Como usar

Requisitos: [uv](https://docs.astral.sh/uv/) (instala o Python e as dependências) e, para os testes em JavaScript, Node.js.
Abra o endereço, cole a URL do vídeo, clique em **Carregar** e dê play.

```sh
uv run server.py      # http://localhost:8000
```

- **Texto:** legendas do YouTube em português (ou traduzidas). Sem legendas, o `yt-dlp` baixa o áudio e o
  `faster-whisper` transcreve (modelo `small`; mude com `WHISPER_MODEL=medium`). O FFmpeg já vem embutido.
- **Sincronismo:** o intérprete sinaliza uma frase por vez; se ele se atrasar, o vídeo pausa até ele terminar.
  Por isso, assistir pode levar cerca do dobro da duração do vídeo.

## Testes

```sh
node --test
uv run python -m unittest discover -s tests -t .
```

## Limites

- A transcrição por fala (vídeos sem legendas) ainda não foi testada de ponta a ponta.
- `window.vlibras` não é uma API documentada e pode mudar. Todo o uso está em `static/vlibras.js`.
- O texto do vídeo é enviado ao serviço de tradução do VLibras.
- A biblioteca de legendas usa endpoints não oficiais do YouTube, que podem bloquear o IP.

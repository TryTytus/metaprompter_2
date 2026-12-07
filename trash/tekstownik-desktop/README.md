# Tekstownik Desktop

Lokalna aplikacja Electron z interfejsem React. Używa oficjalnej integracji **Sign in with ChatGPT** i uprawnienia **ChatGPT plan usage**. Potrzebujesz kwalifikującego się konta ChatGPT Plus lub Pro i zgody na użycie planu przy logowaniu. Tryb lokalny korzysta z dynamicznej rejestracji OpenAI i nie wymaga formularza partnerskiego ani klucza API.

## Uruchomienie

Zainstaluj Node.js 22.12+ albo 24+. W rozpakowanym katalogu `tekstownik-desktop` uruchom:

```sh
npm ci
npm start
```

Przy pierwszym uruchomieniu npm pobiera Electron. Po otwarciu okna kliknij **Continue with ChatGPT**, dokończ logowanie i zgodę w domyślnej przeglądarce, a następnie wróć do Tekstownika. Wybierz model, wpisz polecenie i kliknij **Wyślij**.

Aplikacja otwiera tymczasowy adres zwrotny OAuth na `127.0.0.1` podczas logowania. Tokeny są obsługiwane w procesie głównym i pozostają w jego pamięci. Tekstownik zapamiętuje rejestrację ostatnio użytego konta w katalogu danych aplikacji. Po ponownym uruchomieniu zaloguj się ponownie. **Użyj innego konta** pozwala przeprowadzić nową rejestrację.

[Dokumentacja logowania w aplikacjach lokalnych](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) · [Ustawienia użycia planu ChatGPT](https://chatgpt.com/settings/usage)

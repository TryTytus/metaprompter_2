# MetaPrompter

Minimalistyczna aplikacja desktopowa do dzielenia dużych zadań pomiędzy agentów AI. MetaPrompter najpierw tworzy plan z wymaganymi właściwościami dla każdego kroku, a następnie przekazuje paczki kroków agentom wykonawczym. Wyniki są zapisywane jako edytowalne pliki w folderze `chat_output`.

## Uruchomienie

Wymagany jest Node.js 22.

```sh
npm install
npm start
```

`npm start` buduje interfejs i otwiera aplikację Electron. Przy pierwszym użyciu połącz konto ChatGPT i zaakceptuj dostęp do planu. W trybie deweloperskim folder wyników powstaje w katalogu projektu. W wersji spakowanej aplikacja używa `Dokumenty/MetaPrompter/chat_output`.

## Przepływ pracy

1. Opisz duże zadanie, podaj liczbę kroków oraz liczbę slotów na jednego agenta.
2. Dodaj własne właściwości kroków, np. rezultat, zależności albo kryterium odbioru.
3. Wybierz model oraz tryb sekwencyjny lub współbieżny.
4. Kliknij **Rozpisz i uruchom**. Aplikacja tworzy plan partiami, a następnie uruchamia agentów wykonawczych.
5. Obserwuj kolejkę na dashboardzie. Pliki utworzone przez agentów można otwierać, edytować i zapisywać bez wychodzenia z aplikacji.

Tryb sekwencyjny przekazuje kolejnemu agentowi podsumowania wcześniejszych sesji. Tryb współbieżny uruchamia niezależne paczki równolegle, do ustawionego limitu.

## Kontrola jakości

```sh
npm test
npm run build
```

Aplikacja izoluje interfejs od systemu plików przez bezpieczny most Electron. Nazwy plików zwracane przez agentów są walidowane i nie mogą wyjść poza `chat_output`.

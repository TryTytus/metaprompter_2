import { makeDefinition } from './planner.js';

const properties = [
  { id: 'rezultat', name: 'Rezultat', guidance: 'Co ma powstać po wykonaniu kroku?' },
  { id: 'kryterium_odbioru', name: 'Kryterium odbioru', guidance: 'Po czym poznamy, że krok jest gotowy?' },
  { id: 'zaleznosci', name: 'Zależności', guidance: 'Jakie informacje lub kroki są potrzebne?' },
];

const phases = [
  {
    output: 'Brief strategiczny',
    criterion: 'Ustalenia mają właściciela, źródło i uzgodniony kolejny krok.',
    items: [
      ['Określenie celu projektu', 'Zdefiniuj główny cel sklepu, oczekiwany efekt biznesowy oraz mierniki sukcesu.', 'Jednozdaniowy cel biznesowy i lista trzech mierników.', 'Każdy miernik ma przypisaną wartość docelową.'],
      ['Analiza grupy docelowej', 'Zidentyfikuj najważniejsze segmenty klientów, ich potrzeby i bariery zakupowe.', 'Profil dwóch priorytetowych segmentów.', 'Każdy profil zawiera potrzebę, barierę i motywację zakupu.'],
      ['Badanie konkurencji', 'Porównaj ofertę, ceny i komunikację co najmniej trzech sklepów z podobnym asortymentem.', 'Tabela porównawcza i lista luk rynkowych.', 'Ujęto co najmniej trzy sklepy oraz dwa wyróżniki.'],
      ['Zdefiniowanie propozycji wartości', 'Opisz powód, dla którego klient wybierze ten sklep, oraz dowody potwierdzające obietnicę.'],
      ['Wstępny dobór asortymentu', 'Zaplanuj kategorie startowe i minimalną liczbę produktów w każdej kategorii.'],
      ['Określenie modelu sprzedaży', 'Zaplanuj sposób zakupu towaru, poziomy cen i podstawowe warunki dostawy.'],
      ['Identyfikacja ryzyk', 'Spisz ryzyka dotyczące dostawców, zapasów, technologii i harmonogramu.'],
      ['Zdefiniowanie zakresu MVP', 'Ustal funkcjonalności wymagane na start i przypisz im priorytety.'],
      ['Przygotowanie budżetu', 'Oszacuj koszty uruchomienia, obsługi sklepu i działań marketingowych.'],
      ['Uzgodnienie harmonogramu', 'Ustal kamienie milowe, osoby odpowiedzialne oraz docelową datę uruchomienia.'],
    ],
  },
  {
    output: 'Materiały oferty',
    criterion: 'Opracowanie pokrywa cały asortyment startowy i wskazuje brakujące dane.',
    items: [
      ['Wybór dostawców', 'Zbierz oferty i porównaj minimalne zamówienia, terminy i ceny zakupu.'],
      ['Weryfikacja dokumentacji produktów', 'Zbierz certyfikaty i dokumenty, na których opierają się opisy produktów.'],
      ['Lista produktów startowych', 'Przygotuj listę SKU, wariantów i jednostek sprzedaży.'],
      ['Schemat danych produktowych', 'Określ pola wymagane dla wszystkich produktów oraz atrybuty właściwe kategoriom.'],
      ['Zasady cenowe', 'Oblicz ceny detaliczne z uwzględnieniem marży, podatków i kosztów wysyłki.'],
      ['Plan uzupełniania zapasów', 'Ustal progi zamówień i terminy uzupełniania stanów.'],
      ['Standard zdjęć produktowych', 'Zdefiniuj kadry, tła, rozdzielczość i nazewnictwo plików.'],
      ['Zasady pakowania', 'Zaprojektuj sposób pakowania produktów i dobierz materiały dla różnych gabarytów.'],
      ['Warunki dostaw', 'Wybierz przewoźników i zdefiniuj stawki, progi oraz czasy dostaw.'],
      ['Proces reklamacji i zwrotów', 'Rozpisz ścieżkę klienta oraz czynności magazynowe i finansowe.'],
    ],
  },
  {
    output: 'Specyfikacja doświadczenia użytkownika',
    criterion: 'Rozwiązanie można przejść od wejścia do kolejnej przewidzianej akcji.',
    items: [
      ['Architektura informacji', 'Zaprojektuj nawigację główną, kategorie i strony pomocnicze.'],
      ['Mapa ścieżki zakupowej', 'Rozpisz działania klienta od pierwszej wizyty do potwierdzenia zamówienia.'],
      ['Makieta strony głównej', 'Rozmieść kategorie, elementy oferty i wejścia do ścieżki zakupowej.'],
      ['Makieta listy produktów', 'Ustal układ kart produktów, filtrów i sortowania.'],
      ['Makieta karty produktu', 'Rozpisz kolejność informacji, warianty i akcję dodania do koszyka.'],
      ['Makieta koszyka', 'Zaprojektuj zmianę ilości, usuwanie pozycji i prezentację kosztów.'],
      ['Makieta płatności', 'Uprość sekcje danych, dostawy, płatności i podsumowania.'],
      ['Stany pustki i błędów', 'Przygotuj komunikaty dla braku wyników, wyprzedanych produktów i błędów formularzy.'],
      ['Prototyp mobilny', 'Połącz kluczowe widoki w nawigowalny prototyp na telefon.'],
      ['Sprawdzenie prototypu', 'Przejdź zadania zakupowe z uczestnikami i uszereguj zgłoszone problemy.'],
    ],
  },
  {
    output: 'Element systemu wizualnego',
    criterion: 'Element ma opis stanów i odpowiada wariantom użytym w makietach.',
    items: [
      ['Kierunek wizualny', 'Zbierz inspiracje i uzgodnij charakter marki oraz sposób prezentacji produktów.'],
      ['Paleta kolorów', 'Ustal kolory tekstu, tła, akcji i stanów oraz sprawdź ich kontrast.'],
      ['Skala typografii', 'Zdefiniuj style nagłówków, tekstu, etykiet i cen.'],
      ['Biblioteka podstawowych komponentów', 'Zaprojektuj przyciski, pola, selektory i komunikaty w potrzebnych stanach.'],
      ['Komponent karty produktu', 'Ustal wygląd zdjęcia, nazwy, ceny, dostępności oraz akcji.'],
      ['Układy responsywne', 'Doprecyzuj siatkę i zachowanie ekranów na telefonie, tablecie i komputerze.'],
      ['Projekt strony głównej', 'Nanieś wybrany styl na zweryfikowaną makietę i uzupełnij treści.'],
      ['Projekt katalogu i produktu', 'Zaprojektuj listę i szczegóły produktu w wariantach mobilnym i desktopowym.'],
      ['Projekt koszyka i płatności', 'Przygotuj widoki wraz ze stanami walidacji i potwierdzenia.'],
      ['Dokumentacja do wdrożenia', 'Oznacz komponenty, parametry i wymagane pliki w projekcie.'],
    ],
  },
  {
    output: 'Konfiguracja środowiska sklepu',
    criterion: 'Konfigurację odtworzono i sprawdzono na środowisku testowym.',
    items: [
      ['Wybór platformy handlowej', 'Porównaj rozwiązania pod kątem funkcji, kosztu i utrzymania.'],
      ['Konfiguracja domeny', 'Przygotuj strefę DNS i połączenie z docelową platformą.'],
      ['Środowiska robocze', 'Uruchom niezależne środowiska testowe i produkcyjne.'],
      ['Konfiguracja katalogu', 'Odwzoruj strukturę kategorii, wariantów i atrybutów na platformie.'],
      ['Import produktów', 'Zaimportuj kartotekę produktów i uzgodnij ewentualne różnice danych.'],
      ['Konfiguracja stanów magazynowych', 'Powiąż SKU z lokalizacjami i ustaw rezerwację towaru.'],
      ['Konfiguracja koszyka', 'Ustaw obliczanie sumy, rabatów i kosztu dostawy.'],
      ['Integracja płatności', 'Uruchom testowe metody płatności oraz obsługę poprawnych i błędnych transakcji.'],
      ['Integracja dostaw', 'Podłącz metody, cenniki i przekazywanie statusów przesyłki.'],
      ['Obsługa zamówień', 'Ustaw role, statusy i obieg zamówienia od opłacenia do wysyłki.'],
    ],
  },
  {
    output: 'Treści gotowe do publikacji',
    criterion: 'Treść jest przypisana do strony, sprawdzona z danymi produktu i gotowa do wprowadzenia.',
    items: [
      ['Ton komunikacji', 'Opracuj zasady języka marki i przykłady komunikatów.'],
      ['Szablon opisu produktu', 'Określ strukturę korzyści, cech, składu i sposobu użycia.'],
      ['Opisy produktów startowych', 'Przygotuj i zweryfikuj opisy dla całej oferty startowej.'],
      ['Opisy kategorii', 'Napisz jasne wprowadzenia wyjaśniające różnice między kategoriami.'],
      ['Komunikaty strony głównej', 'Uzupełnij nagłówki, akcje i treści prowadzące do kolekcji.'],
      ['Strona o sklepie', 'Opisz historię, misję i praktyki stojące za ofertą.'],
      ['Informacje o dostawie i zwrotach', 'Przygotuj czytelną wersję zasad obsługi dla klientów.'],
      ['Szablony wiadomości transakcyjnych', 'Napisz treści potwierdzeń, zmian statusu i wiadomości o wysyłce.'],
      ['Metadane wyszukiwania', 'Wypełnij tytuły i opisy najważniejszych stron i kategorii.'],
      ['Kontrola treści w podglądzie', 'Sprawdź publikacje, odnośniki, zdjęcia oraz spójność nazw.'],
    ],
  },
  {
    output: 'Protokół weryfikacji',
    criterion: 'Zapisano scenariusze, wyniki i priorytety problemów.',
    items: [
      ['Plan testów akceptacyjnych', 'Ustal scenariusze na podstawie zakresu MVP i przypisz osoby testujące.'],
      ['Test nawigacji i filtrów', 'Zweryfikuj kategorie, wyszukiwanie, filtry i komunikaty o braku wyników.'],
      ['Test koszyka', 'Sprawdź warianty, limity ilości, wyliczenia cen oraz usuwanie pozycji.'],
      ['Test procesu zakupu', 'Przejdź ścieżki gościa i klienta, sprawdzając zapis zamówień.'],
      ['Test integracji płatności', 'Sprawdź powodzenie, odrzucenie i anulowanie transakcji testowej.'],
      ['Test dostaw', 'Zweryfikuj koszt, dostępność metod, etykiety i linki do śledzenia.'],
      ['Test dostępności', 'Przejdź kluczowe ekrany klawiaturą i sprawdź etykiety oraz kontrast.'],
      ['Test urządzeń i przeglądarek', 'Sprawdź kluczowe ścieżki na wspieranych rozmiarach i przeglądarkach.'],
      ['Pomiar wydajności', 'Zmierz czas ładowania głównych ekranów i wskaż największe obciążenia.'],
      ['Powtórne testy poprawek', 'Zweryfikuj zgłoszone problemy po wdrożeniu zmian.'],
    ],
  },
  {
    output: 'Materiały kampanii startowej',
    criterion: 'Materiał ma kanał, odbiorcę, termin oraz miernik.',
    items: [
      ['Plan kampanii startowej', 'Wybierz cele kampanii, kanały i termin rozpoczęcia.'],
      ['Segmentacja odbiorców kampanii', 'Dopasuj komunikaty do najważniejszych grup klientów.'],
      ['Kalendarz publikacji', 'Zaplanuj częstotliwość, formaty i daty komunikacji.'],
      ['Kreacje do mediów społecznościowych', 'Przygotuj teksty i pliki zgodne z formatami wybranych kanałów.'],
      ['Wiadomość otwarcia sklepu', 'Przygotuj treść e-maila, temat i odnośnik do kluczowej oferty.'],
      ['Strony kampanijne', 'Dopasuj docelowe strony do obietnic w kreacjach.'],
      ['Kody i zasady promocji', 'Ustal benefity, ograniczenia i czas obowiązywania promocji.'],
      ['Parametry pomiarowe', 'Ustal nazewnictwo kampanii i uzupełnij parametry odnośników.'],
      ['Konfiguracja analityki', 'Zweryfikuj zdarzenia od wejścia do zakupu i raporty kampanii.'],
      ['Próba kampanii', 'Wykonaj wysyłkę testową, sprawdź linki i zatwierdź harmonogram.'],
    ],
  },
  {
    output: 'Zapis decyzji uruchomieniowych',
    criterion: 'Czynność ma właściciela, rezultat i uzgodniony sposób weryfikacji.',
    items: [
      ['Lista kontrolna startu', 'Spisz wymagania i właścicieli decyzji przed publikacją.'],
      ['Potwierdzenie stanu towaru', 'Porównaj zapasy fizyczne z wartościami w panelu sklepu.'],
      ['Szkolenie obsługi', 'Przećwicz przetwarzanie zamówień, odpowiedzi i typowe problemy.'],
      ['Plan wsparcia na start', 'Ustal terminy dyżurów, kanały kontaktu i sposób przekazywania zgłoszeń.'],
      ['Kopia konfiguracji', 'Wyeksportuj ustawienia i przygotuj procedurę przywrócenia.'],
      ['Próba uruchomienia', 'Przejdź listę kontrolną na środowisku testowym.'],
      ['Akceptacja do publikacji', 'Zweryfikuj wyniki prób i potwierdź gotowość poszczególnych obszarów.'],
      ['Publikacja sklepu', 'Udostępnij produkcyjną domenę w ustalonym oknie startowym.'],
      ['Sprawdzenie po publikacji', 'Złóż kontrolne zamówienie na działającej domenie i potwierdź obieg.'],
      ['Start kampanii', 'Uruchom uzgodnione kanały i sprawdź, czy ruch trafia na poprawne strony.'],
    ],
  },
  {
    output: 'Ustalenia po uruchomieniu',
    criterion: 'Wnioski są zapisane z danymi, priorytetem i następnym działaniem.',
    items: [
      ['Monitorowanie pierwszych zamówień', 'Sprawdź błędy transakcji, kompletność zamówień i opóźnienia obsługi.'],
      ['Weryfikacja danych o ruchu', 'Porównaj wejścia i zdarzenia z danymi w panelu platformy.'],
      ['Przegląd zgłoszeń klientów', 'Zidentyfikuj najczęstsze problemy i ustal działania zaradcze.'],
      ['Ocena konwersji', 'Przeanalizuj przejścia między katalogiem, koszykiem i zakupem.'],
      ['Ocena stanów magazynowych', 'Określ tempo sprzedaży i zaktualizuj terminy zamawiania.'],
      ['Ocena kanałów kampanii', 'Porównaj koszty, zainteresowanie i wyniki sprzedaży z celami.'],
      ['Priorytety poprawek', 'Uszereguj problemy i usprawnienia według wpływu i nakładu.'],
      ['Plan kolejnej iteracji', 'Ustal zakres najbliższych zmian i jednostki odpowiedzialne za realizację.'],
      ['Przekazanie do utrzymania', 'Udostępnij instrukcje, raporty i harmonogram przeglądów zespołowi.'],
      ['Podsumowanie projektu', 'Zestaw wyniki z celami i zapisz najważniejsze wnioski na kolejne wdrożenia.'],
    ],
  },
];

export function createExample() {
  const config = {
    task: 'Zaprojektuj i uruchom sklep internetowy z produktami ekologicznymi. Przygotuj strategię, UX, wdrożenie techniczne, treści, testy i plan startu.',
    stepCount: '100',
    slots: '10',
    properties,
  };

  let number = 0;
  const steps = phases.flatMap(({ items, output, criterion }) => items.map(([topic, description, result, acceptance]) => {
    number += 1;
    return {
      number,
      topic,
      description,
      properties: {
        rezultat: result ?? `${output} — ${topic.toLocaleLowerCase('pl')}.`,
        kryterium_odbioru: acceptance ?? criterion,
        zaleznosci: number === 1 ? 'Opis i założenia projektu.' : `Ustalenia z kroku ${number - 1}.`,
      },
    };
  }));

  return { config, plan: { definition: makeDefinition(config), steps, example: true } };
}

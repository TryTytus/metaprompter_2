# Lekcja: QCheckBox — zgoda na powiadomienia

## Historia
Dołączasz do klubu książki i wypełniasz formularz rejestracyjny. Klub chce wiedzieć, czy zgadzasz się otrzymywać powiadomienia e-mail, dlatego formularz potrzebuje pola, które można niezależnie zaznaczyć lub odznaczyć.

## Zadanie
W pliku `starter.cpp` samodzielnie utwórz obiekt `QCheckBox`, ustaw jego tekst na „Chcę otrzymywać powiadomienia e-mail” i stan początkowy na niezaznaczony. Dodaj go do istniejącego układu. Podepnij sygnał `toggled(bool)` do własnej reakcji, która aktualizuje etykietę statusu zależnie od tego, czy zgoda jest aktywna. Sprawdź bieżący stan pola za pomocą `isChecked()` i wykorzystaj wynik, na przykład do ustawienia początkowej treści statusu. Uruchom program i sprawdź, czy status zmienia się po zaznaczeniu oraz odznaczeniu pola.

## Składnia przydatna w zadaniu
Przykład z innej sytuacji — wybór przypomnienia o podlewaniu roślin:

```cpp
auto *reminder = new QCheckBox("Przypominaj mi o podlewaniu", parent);
reminder->setChecked(true);

connect(reminder, &QCheckBox::toggled, this, [this](bool enabled) {
    updateReminderMessage(enabled);
});

bool reminderEnabled = reminder->isChecked();
```

`setChecked(bool)` ustawia stan, `toggled(bool)` emituje nowy stan po zmianie, a `isChecked()` zwraca aktualną wartość logiczną. Przykład pokazuje składnię na innym zastosowaniu — nie wklejaj go jako rozwiązania formularza.
//! The bridge's own texts (the notification area icon, its menu and the Windows notifications) in
//! the six languages of the dashboard. The language is the one chosen in the dashboard, else that
//! of Windows when it is one of the six, else French.
#![cfg_attr(not(windows), allow(dead_code))]

/// A language of the dashboard.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lang {
    Fr,
    En,
    Es,
    Pt,
    De,
    It,
}

/// The language codes the settings accept.
pub const CODES: [&str; 6] = ["fr", "en", "es", "pt", "de", "it"];

impl Lang {
    /// The language of a code such as `de` or `de-DE`, if it is one of the six.
    #[must_use]
    pub fn from_code(code: &str) -> Option<Self> {
        let base = code.split(['-', '_', '.']).next()?.to_ascii_lowercase();
        Some(match base.as_str() {
            "fr" => Self::Fr,
            "en" => Self::En,
            "es" => Self::Es,
            "pt" => Self::Pt,
            "de" => Self::De,
            "it" => Self::It,
            _ => return None,
        })
    }

    /// The language chosen in the settings, else that of the system, else French.
    #[must_use]
    pub fn chosen(setting: Option<&str>) -> Self {
        setting
            .and_then(Self::from_code)
            .or_else(|| system_locale().as_deref().and_then(Self::from_code))
            .unwrap_or(Self::Fr)
    }
}

#[cfg(windows)]
#[allow(unsafe_code)]
fn system_locale() -> Option<String> {
    use windows_sys::Win32::Globalization::GetUserDefaultLocaleName;
    let mut name = [0u16; 85];
    // SAFETY: the buffer holds LOCALE_NAME_MAX_LENGTH (85) characters, its length is passed.
    let len = unsafe { GetUserDefaultLocaleName(name.as_mut_ptr(), 85) };
    let len = usize::try_from(len).ok().filter(|&n| n > 1)?;
    Some(String::from_utf16_lossy(&name[..len - 1]))
}

#[cfg(not(windows))]
fn system_locale() -> Option<String> {
    std::env::var("LANG").ok()
}

/// A text of the bridge.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Text {
    OpenDashboard,
    /// Followed by the state.
    State,
    Starting,
    StartWithWindows,
    LocalNetwork,
    Overlay,
    /// Opens the overlay's editor.
    OverlayEditor,
    OverlayUnavailable,
    OpenLogs,
    /// Followed by the address.
    Tablet,
    Copy,
    Quit,
    LanConfirm,
    PassphraseRefused,
    PassphraseRefusedHelp,
    AddressCopied,
    Connected,
    ConnectedNoData,
    WaitingForGame,
    NoPassphrase,
    Demo,
}

/// The text in a language.
#[must_use]
#[allow(clippy::too_many_lines)]
pub fn t(lang: Lang, text: Text) -> &'static str {
    use Lang::{De, En, Es, Fr, It, Pt};
    use Text::*;
    match (text, lang) {
        (OpenDashboard, Fr) => "Ouvrir le tableau de bord",
        (OpenDashboard, En) => "Open the dashboard",
        (OpenDashboard, Es) => "Abrir el panel",
        (OpenDashboard, Pt) => "Abrir o painel",
        (OpenDashboard, De) => "Dashboard öffnen",
        (OpenDashboard, It) => "Apri la dashboard",

        (State, Fr) => "État",
        (State, En) => "State",
        (State, Es) => "Estado",
        (State, Pt) => "Estado",
        (State, De) => "Status",
        (State, It) => "Stato",

        (Starting, Fr) => "démarrage",
        (Starting, En) => "starting",
        (Starting, Es) => "iniciando",
        (Starting, Pt) => "a iniciar",
        (Starting, De) => "wird gestartet",
        (Starting, It) => "avvio",

        (StartWithWindows, Fr) => "Démarrer avec Windows",
        (StartWithWindows, En) => "Start with Windows",
        (StartWithWindows, Es) => "Iniciar con Windows",
        (StartWithWindows, Pt) => "Iniciar com o Windows",
        (StartWithWindows, De) => "Mit Windows starten",
        (StartWithWindows, It) => "Avvia con Windows",

        (LocalNetwork, Fr) => "Réseau local",
        (LocalNetwork, En) => "Local network",
        (LocalNetwork, Es) => "Red local",
        (LocalNetwork, Pt) => "Rede local",
        (LocalNetwork, De) => "Lokales Netzwerk",
        (LocalNetwork, It) => "Rete locale",

        (Overlay, Fr) => "Overlay en jeu",
        (Overlay, En) => "In-game overlay",
        (Overlay, Es) => "Overlay en el juego",
        (Overlay, Pt) => "Overlay no jogo",
        (Overlay, De) => "Overlay im Spiel",
        (Overlay, It) => "Overlay in gioco",

        (OverlayEditor, Fr) => "Modifier l'overlay…",
        (OverlayEditor, En) => "Edit the overlay…",
        (OverlayEditor, Es) => "Editar el overlay…",
        (OverlayEditor, Pt) => "Editar o overlay…",
        (OverlayEditor, De) => "Overlay bearbeiten…",
        (OverlayEditor, It) => "Modifica l'overlay…",

        (OverlayUnavailable, Fr) => "L'overlay ne peut pas s'ouvrir",
        (OverlayUnavailable, En) => "The overlay cannot open",
        (OverlayUnavailable, Es) => "El overlay no puede abrirse",
        (OverlayUnavailable, Pt) => "O overlay não pode abrir",
        (OverlayUnavailable, De) => "Das Overlay kann nicht geöffnet werden",
        (OverlayUnavailable, It) => "L'overlay non può aprirsi",

        (OpenLogs, Fr) => "Ouvrir les journaux",
        (OpenLogs, En) => "Open the logs",
        (OpenLogs, Es) => "Abrir los registros",
        (OpenLogs, Pt) => "Abrir os registos",
        (OpenLogs, De) => "Protokolle öffnen",
        (OpenLogs, It) => "Apri i log",

        (Tablet, Fr) => "Tablette",
        (Tablet, En) => "Tablet",
        (Tablet, Es) => "Tableta",
        (Tablet, Pt) => "Tablet",
        (Tablet, De) => "Tablet",
        (Tablet, It) => "Tablet",

        (Copy, Fr) => "copier",
        (Copy, En) => "copy",
        (Copy, Es) => "copiar",
        (Copy, Pt) => "copiar",
        (Copy, De) => "kopieren",
        (Copy, It) => "copia",

        (Quit, Fr) => "Quitter",
        (Quit, En) => "Quit",
        (Quit, Es) => "Salir",
        (Quit, Pt) => "Sair",
        (Quit, De) => "Beenden",
        (Quit, It) => "Esci",

        (LanConfirm, Fr) => {
            "Ouvrir le tableau de bord au réseau local ?\n\nTout appareil de ce réseau pourra lire la \
             télémétrie et déclencher les actions du jeu proposées par le tableau de bord. \
             À n'utiliser que sur un réseau de confiance.\n\nStarDashboard va redémarrer."
        }
        (LanConfirm, En) => {
            "Open the dashboard to the local network?\n\nAny device on this network will be able to \
             read the telemetry and trigger the game actions offered by the dashboard. \
             Use it only on a trusted network.\n\nStarDashboard will restart."
        }
        (LanConfirm, Es) => {
            "¿Abrir el panel a la red local?\n\nCualquier dispositivo de esta red podrá leer la \
             telemetría y activar las acciones del juego que ofrece el panel. \
             Úsalo solo en una red de confianza.\n\nStarDashboard se reiniciará."
        }
        (LanConfirm, Pt) => {
            "Abrir o painel à rede local?\n\nQualquer dispositivo desta rede poderá ler a \
             telemetria e acionar as ações do jogo oferecidas pelo painel. \
             Use apenas numa rede de confiança.\n\nO StarDashboard vai reiniciar."
        }
        (LanConfirm, De) => {
            "Dashboard für das lokale Netzwerk öffnen?\n\nJedes Gerät in diesem Netzwerk kann dann die \
             Telemetrie lesen und die Spielaktionen des Dashboards auslösen. \
             Nur in einem vertrauenswürdigen Netzwerk verwenden.\n\nStarDashboard wird neu gestartet."
        }
        (LanConfirm, It) => {
            "Aprire la dashboard alla rete locale?\n\nQualsiasi dispositivo di questa rete potrà leggere \
             la telemetria e attivare le azioni di gioco offerte dalla dashboard. \
             Usala solo su una rete affidabile.\n\nStarDashboard verrà riavviato."
        }

        (PassphraseRefused, Fr) => "Passphrase refusée par le jeu",
        (PassphraseRefused, En) => "Passphrase refused by the game",
        (PassphraseRefused, Es) => "El juego rechazó la frase de acceso",
        (PassphraseRefused, Pt) => "Frase de acesso recusada pelo jogo",
        (PassphraseRefused, De) => "Passphrase vom Spiel abgelehnt",
        (PassphraseRefused, It) => "Passphrase rifiutata dal gioco",

        (PassphraseRefusedHelp, Fr) => {
            "Ouvrez le tableau de bord pour saisir la passphrase de télémétrie du jeu."
        }
        (PassphraseRefusedHelp, En) => {
            "Open the dashboard to enter the game's telemetry passphrase."
        }
        (PassphraseRefusedHelp, Es) => {
            "Abre el panel para introducir la frase de acceso de telemetría del juego."
        }
        (PassphraseRefusedHelp, Pt) => {
            "Abra o painel para introduzir a frase de acesso de telemetria do jogo."
        }
        (PassphraseRefusedHelp, De) => {
            "Öffnen Sie das Dashboard, um die Telemetrie-Passphrase des Spiels einzugeben."
        }
        (PassphraseRefusedHelp, It) => {
            "Apri la dashboard per inserire la passphrase di telemetria del gioco."
        }

        (AddressCopied, Fr) => "Adresse copiée",
        (AddressCopied, En) => "Address copied",
        (AddressCopied, Es) => "Dirección copiada",
        (AddressCopied, Pt) => "Endereço copiado",
        (AddressCopied, De) => "Adresse kopiert",
        (AddressCopied, It) => "Indirizzo copiato",

        (Connected, Fr) => "connecté au jeu",
        (Connected, En) => "connected to the game",
        (Connected, Es) => "conectado al juego",
        (Connected, Pt) => "ligado ao jogo",
        (Connected, De) => "mit dem Spiel verbunden",
        (Connected, It) => "connesso al gioco",

        (ConnectedNoData, Fr) => "connecté, pas de données",
        (ConnectedNoData, En) => "connected, no data",
        (ConnectedNoData, Es) => "conectado, sin datos",
        (ConnectedNoData, Pt) => "ligado, sem dados",
        (ConnectedNoData, De) => "verbunden, keine Daten",
        (ConnectedNoData, It) => "connesso, nessun dato",

        (WaitingForGame, Fr) => "en attente du jeu",
        (WaitingForGame, En) => "waiting for the game",
        (WaitingForGame, Es) => "esperando al juego",
        (WaitingForGame, Pt) => "à espera do jogo",
        (WaitingForGame, De) => "warte auf das Spiel",
        (WaitingForGame, It) => "in attesa del gioco",

        (NoPassphrase, Fr) => "passphrase introuvable",
        (NoPassphrase, En) => "passphrase not found",
        (NoPassphrase, Es) => "frase de acceso no encontrada",
        (NoPassphrase, Pt) => "frase de acesso não encontrada",
        (NoPassphrase, De) => "Passphrase nicht gefunden",
        (NoPassphrase, It) => "passphrase non trovata",

        (Demo, Fr) => "démo",
        (Demo, En) => "demo",
        (Demo, Es) => "demo",
        (Demo, Pt) => "demo",
        (Demo, De) => "Demo",
        (Demo, It) => "demo",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_language_codes() {
        assert_eq!(Lang::from_code("de-DE"), Some(Lang::De));
        assert_eq!(Lang::from_code("pt_BR.UTF-8"), Some(Lang::Pt));
        assert_eq!(Lang::from_code("EN"), Some(Lang::En));
        assert_eq!(Lang::from_code("nl-NL"), None);
        assert_eq!(Lang::chosen(Some("it")), Lang::It);
        for code in CODES {
            assert!(Lang::from_code(code).is_some());
        }
    }

    #[test]
    fn every_text_is_written_in_every_language() {
        for lang in CODES.map(|code| Lang::from_code(code).unwrap_or(Lang::Fr)) {
            assert!(!t(lang, Text::Quit).is_empty());
            assert!(!t(lang, Text::LanConfirm).is_empty());
        }
        assert_ne!(t(Lang::De, Text::Quit), t(Lang::Fr, Text::Quit));
    }
}

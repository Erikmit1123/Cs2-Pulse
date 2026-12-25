import { useCallback, useEffect, useRef, useState } from 'react';
import { DeepReportSection } from './components/DeepReportSection';
import { DemoHighlightsPlayer } from './components/DemoHighlightsPlayer';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HltvTop20Section } from './components/HltvTop20Section';
import { LiquidFluidBackground } from './components/LiquidFluidBackground';
import { PlayerTelemetryView } from './components/PlayerTelemetryView';
import { StickySubNav } from './components/StickySubNav';
import { TopBar } from './components/TopBar';
import { VsComparisonSection } from './components/VsComparisonSection';
import { PRO_PLAYERS_ROSTER } from './data/proPlayersRoster';
import type { PlayerProfile, PlayerSearchResponse } from './types/cs2';

export default function App() {
  const [proPlayers, setProPlayers] = useState<readonly PlayerProfile[]>(PRO_PLAYERS_ROSTER);
  const [activePlayer, setActivePlayer] = useState<PlayerProfile>(PRO_PLAYERS_ROSTER[0]);
  const [comparePlayerA, setComparePlayerA] = useState<PlayerProfile>(PRO_PLAYERS_ROSTER[2]);
  const [comparePlayerB, setComparePlayerB] = useState<PlayerProfile>(PRO_PLAYERS_ROSTER[0]);
  const [searchError, setSearchError] = useState<PlayerSearchResponse['error'] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => new Date().toISOString());

  const activeLookupRef = useRef<string>(PRO_PLAYERS_ROSTER[0].steamId64);
  const searchRequestIdRef = useRef<number>(0);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // Silent 60-second background synchronization with real FACEIT & Steam endpoints
  useEffect(() => {
    let mounted = true;

    const silentSync = async () => {
      const targetAtStart = activeLookupRef.current;
      try {
        const [prosRes, activeRes] = await Promise.all([
          fetch('/api/pro-players'),
          fetch(`/api/player/${encodeURIComponent(targetAtStart)}`),
        ]);

        if (!mounted) return;

        if (prosRes.ok) {
          const prosJson = (await prosRes.json()) as {
            players: PlayerProfile[];
            syncedAt: string;
          };
          if (prosJson.players?.length && mounted) {
            setProPlayers(prosJson.players);
            setLastSyncedAt(prosJson.syncedAt);
          }
        }

        if (activeRes.ok) {
          const activeJson = (await activeRes.json()) as PlayerSearchResponse;
          if (
            activeJson.ok &&
            activeJson.player &&
            mounted &&
            activeLookupRef.current === targetAtStart
          ) {
            setActivePlayer(activeJson.player);
          }
        }
      } catch {
        // Silent background sync never interrupts UI on transient network loss
      }
    };

    silentSync();
    const intervalId = window.setInterval(silentSync, 60_000);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const handleSearchPlayer = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const requestId = ++searchRequestIdRef.current;
    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch(`/api/player/${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as PlayerSearchResponse;

      if (requestId !== searchRequestIdRef.current) return;

      if (!data.ok || !data.player) {
        setSearchError(
          data.error ?? {
            code: 'NOT_FOUND',
            title: 'Ошибка поиска',
            message: 'Не удалось загрузить профиль игрока.',
          }
        );
        scrollToSection('profile');
        return;
      }

      const resolved = data.player;
      activeLookupRef.current =
        resolved.steamId64 && /^7656119\d{10}$/.test(resolved.steamId64)
          ? resolved.steamId64
          : resolved.nickname;
      setActivePlayer(resolved);
      setComparePlayerA(resolved);
      scrollToSection('profile');
    } catch {
      if (requestId !== searchRequestIdRef.current) return;
      setSearchError({
        code: 'NOT_FOUND',
        title: 'Сбой соединения',
        message: 'Не удалось связаться с сервером телеметрии.',
      });
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsSearching(false);
      }
    }
  };

  const handleSelectProPlayer = (pro: PlayerProfile) => {
    ++searchRequestIdRef.current;
    setSearchError(null);
    activeLookupRef.current = pro.steamId64;
    setActivePlayer(pro);
    scrollToSection('profile');
  };

  const handleCompareWithPro = (target: PlayerProfile) => {
    if (target.hltvRank) {
      setComparePlayerB(target);
    } else {
      setComparePlayerA(target);
    }
    scrollToSection('compare');
  };

  const handleOpenReportForPlayer = (target: PlayerProfile) => {
    activeLookupRef.current = target.steamId64 || target.nickname;
    setActivePlayer(target);
    scrollToSection('reports');
  };

  return (
    <div className="min-h-screen relative text-white">
      <LiquidFluidBackground />

      <div className="relative z-10 flex flex-col min-h-screen">
        <TopBar
          onNavigate={scrollToSection}
          onOpenReport={() => scrollToSection('reports')}
        />

        <StickySubNav onNavigate={scrollToSection} />

        <main className="flex-1">
          <HeroSection
            activePlayer={activePlayer}
            quickPlayers={proPlayers}
            onSelectQuickPlayer={handleSelectProPlayer}
            onSearch={handleSearchPlayer}
            onJumpToTop20={() => scrollToSection('top20')}
            isSearching={isSearching}
            lastSyncedAt={lastSyncedAt}
          />

          <PlayerTelemetryView
            player={activePlayer}
            searchError={searchError}
            onDismissError={() => setSearchError(null)}
            onCompareWithPro={handleCompareWithPro}
            onOpenReportForPlayer={handleOpenReportForPlayer}
          />

          <HltvTop20Section
            players={proPlayers}
            selectedPlayerId={activePlayer.id}
            onSelectPlayer={handleSelectProPlayer}
            onComparePlayer={handleCompareWithPro}
          />

          <VsComparisonSection
            playerA={comparePlayerA}
            playerB={comparePlayerB}
            proPlayers={proPlayers}
            onChangePlayerA={setComparePlayerA}
            onChangePlayerB={setComparePlayerB}
          />

          <DeepReportSection player={activePlayer} />

          <DemoHighlightsPlayer />
        </main>

        <Footer onNavigate={scrollToSection} />
      </div>
    </div>
  );
}

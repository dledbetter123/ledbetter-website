package main

import (
	"net/http/httptest"
	"testing"
)

func TestIsIndexCrawler(t *testing.T) {
	cases := []struct {
		ua   string
		want bool
	}{
		// User-Agents seen on real chat turns (conversations bucket, 2026-11-22 to 12-06).
		{"Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/141.0.7390.122 Safari/537.36", true},
		{"Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/136.0.0.0 Safari/537.36", true},
		{"Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", true},
		{"Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)", true},
		// People, and agents acting for a person.
		{"Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1", false},
		{"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36", false},
		{"Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)", false},
		{"Claude-User (claude-code/2.1.0; +https://support.anthropic.com/)", false},
		{"", false},
		// MCP turns are deliberate, whatever agent sits behind them.
		{"MCP · Mozilla/5.0 (compatible; Googlebot/2.1)", false},
	}
	for _, c := range cases {
		r := httptest.NewRequest("POST", "/api/chat", nil)
		r.Header.Set("User-Agent", c.ua)
		if got := isIndexCrawler(r); got != c.want {
			t.Errorf("isIndexCrawler(%q) = %v, want %v", c.ua, got, c.want)
		}
	}
}

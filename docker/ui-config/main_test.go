package main

import (
	"strings"
	"testing"
)

func TestReadConfig(t *testing.T) {
	tests := []struct {
		name    string
		env     map[string]string
		base    string
		api     string
		wantErr bool
	}{
		{name: "root defaults", base: "/", api: "/"},
		{name: "subpath defaults api", env: map[string]string{"UI_BASE_PATH": "/influxdb"}, base: "/influxdb/", api: "/influxdb/"},
		{name: "separate api", env: map[string]string{"UI_BASE_PATH": "/influxdb/", "UI_API_BASE_PATH": "/api-prefix"}, base: "/influxdb/", api: "/api-prefix/"},
		{name: "relative path", env: map[string]string{"UI_BASE_PATH": "influxdb"}, wantErr: true},
		{name: "path traversal", env: map[string]string{"UI_BASE_PATH": "/influxdb/../admin"}, wantErr: true},
		{name: "protocol relative", env: map[string]string{"UI_BASE_PATH": "//example.com"}, wantErr: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := readConfig(func(key string) string { return tt.env[key] })
			if (err != nil) != tt.wantErr {
				t.Fatalf("readConfig() error = %v, wantErr %v", err, tt.wantErr)
			}
			if err == nil && (got.BasePath != tt.base || got.APIBasePath != tt.api) {
				t.Fatalf("readConfig() paths = %q, %q", got.BasePath, got.APIBasePath)
			}
		})
	}
}

func TestRenderEscapesScriptContent(t *testing.T) {
	html, err := render([]byte(`<base href="__UI_BASE_PATH__"><script>window.config=__UI_RUNTIME_CONFIG__;</script>`), config{
		BasePath: "/influxdb/", APIBasePath: `</script><script>alert(1)</script>`,
	})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(html), `</script><script>alert`) || !strings.Contains(string(html), `\u003c/script\u003e`) {
		t.Fatalf("unsafe rendered HTML: %s", html)
	}
	if _, err := render([]byte("no placeholders"), config{}); err == nil {
		t.Fatal("expected an error for a missing placeholder")
	}
}

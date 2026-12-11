package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const assetsPath = "/usr/share/influxdb-ui"

var pathPattern = regexp.MustCompile(`^/(?:[A-Za-z0-9_~-]+(?:[.-][A-Za-z0-9_~-]+)*/)*$`)

type config struct {
	BasePath    string `json:"basePath"`
	APIBasePath string `json:"apiBasePath"`
}

func prefix(name, value string) (string, error) {
	if value == "" {
		value = "/"
	}
	if !strings.HasSuffix(value, "/") {
		value += "/"
	}
	if !pathPattern.MatchString(value) {
		return "", fmt.Errorf("%s must be an absolute URL path without empty or dot segments", name)
	}
	return value, nil
}

func readConfig(getenv func(string) string) (config, error) {
	var c config
	var err error
	if c.BasePath, err = prefix("UI_BASE_PATH", getenv("UI_BASE_PATH")); err != nil {
		return c, err
	}
	apiPath := getenv("UI_API_BASE_PATH")
	if apiPath == "" {
		apiPath = c.BasePath
	}
	if c.APIBasePath, err = prefix("UI_API_BASE_PATH", apiPath); err != nil {
		return c, err
	}
	return c, nil
}

func render(template []byte, c config) ([]byte, error) {
	encoded, err := json.Marshal(c)
	if err != nil {
		return nil, err
	}
	html := string(template)
	for _, replacement := range [][2]string{
		{"__UI_BASE_PATH__", c.BasePath},
		{"__UI_RUNTIME_CONFIG__", string(encoded)},
	} {
		if strings.Count(html, replacement[0]) != 1 {
			return nil, fmt.Errorf("expected exactly one %s placeholder", replacement[0])
		}
		html = strings.Replace(html, replacement[0], replacement[1], 1)
	}
	return []byte(html), nil
}

func run() error {
	if os.Getenv("INFLUXD_ASSETS_PATH") != assetsPath {
		return fmt.Errorf("INFLUXD_ASSETS_PATH must be %s", assetsPath)
	}
	c, err := readConfig(os.Getenv)
	if err != nil {
		return err
	}
	template, err := os.ReadFile(filepath.Join(assetsPath, "index.template.html"))
	if err != nil {
		return err
	}
	html, err := render(template, c)
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(assetsPath, "index.html"), html, 0644)
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "UI configuration:", err)
		os.Exit(1)
	}
}

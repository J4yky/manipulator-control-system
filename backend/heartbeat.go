package main

import (
	"time"

	"github.com/gorilla/websocket"
)

const (
	pingInterval = 1 * time.Second
	pongTimeout  = 3 * time.Second
)

func configureHeartbeat(conn *websocket.Conn) error {
	if err := conn.SetReadDeadline(
		time.Now().Add(pongTimeout),
	); err != nil {
		return err
	}

	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(
			time.Now().Add(pongTimeout),
		)
	})

	return nil
}

func runHeartbeat(conn *websocket.Conn, done <-chan struct{}) {
	ticker := time.NewTicker(pingInterval)
	defer ticker.Stop()

	for {
		select {
		case <-done:
			return

		case <-ticker.C:
			err := conn.WriteControl(
				websocket.PingMessage,
				nil,
				time.Now().Add(time.Second),
			)

			if err != nil {
				_ = conn.Close()
				return
			}
		}
	}
}

package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/term"

	"vtt-home/internal/auth"
)

// setAdmin asks for the username and password of the admin account.
func setAdmin(ctx context.Context, pool *pgxpool.Pool) error {
	if !term.IsTerminal(int(os.Stdin.Fd())) {
		return errors.New("the admin account can only be set in a terminal")
	}
	current, err := auth.AdminName(ctx, pool)
	if err != nil {
		return err
	}
	username, err := askUsername(current)
	if err != nil {
		return err
	}
	password, created, err := askPassword()
	if err != nil {
		return err
	}
	if err := auth.SetAdmin(ctx, pool, username, password); err != nil {
		return err
	}
	if created {
		fmt.Printf("\nYour password, shown only this once:\n\n    %s\n", password)
	}
	fmt.Println("\nThe admin account is saved.")
	if current != "" {
		fmt.Println("Every device has to sign in again.")
	}
	return nil
}

func askUsername(current string) (string, error) {
	prompt := "Username: "
	if current != "" {
		prompt = fmt.Sprintf("Username [%s]: ", current)
	}
	input := bufio.NewReader(os.Stdin)
	for {
		fmt.Print(prompt)
		line, err := input.ReadString('\n')
		if err != nil {
			return "", err
		}
		if username := strings.TrimSpace(line); username != "" {
			return username, nil
		}
		if current != "" {
			return current, nil
		}
	}
}

// askPassword reads the password twice without showing it, or creates one.
func askPassword() (password string, created bool, err error) {
	for {
		password, err = readHidden(fmt.Sprintf("Password (at least %d characters, empty to create one): ", auth.MinPasswordLength))
		if err != nil {
			return "", false, err
		}
		if password == "" {
			return rand.Text(), true, nil
		}
		if utf8.RuneCountInString(password) < auth.MinPasswordLength {
			fmt.Println("That password is too short.")
			continue
		}
		repeated, err := readHidden("Repeat the password: ")
		if err != nil {
			return "", false, err
		}
		if repeated == password {
			return password, false, nil
		}
		fmt.Println("The passwords are not the same.")
	}
}

func readHidden(prompt string) (string, error) {
	fmt.Print(prompt)
	input, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Println()
	return string(input), err
}

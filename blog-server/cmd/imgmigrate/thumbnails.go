package main

import (
	"fmt"
	"image"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"blog-server/internal/imgproc"
)

// 只扫描上传接口生成的主图，避免对缩略图再次生成缩略图。
var masterName = regexp.MustCompile(`^[0-9]+-[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\.webp$`)

func backfillThumbnails(dir string, apply bool) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	count := 0
	for _, e := range entries {
		if !e.Type().IsRegular() || !masterName.MatchString(e.Name()) {
			continue
		}
		stem := strings.TrimSuffix(e.Name(), ".webp")
		raw, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			return err
		}
		img, err := imgproc.Decode(raw, "image/webp")
		if err != nil {
			return fmt.Errorf("%s: %w", e.Name(), err)
		}
		if err := imgproc.ValidateBounds(img.Bounds()); err != nil {
			return err
		}
		added, err := fillVariants(dir, stem, img, apply)
		if err != nil {
			return err
		}
		count += added
	}
	fmt.Printf("缺失缩略图 %d 张，执行写入=%t\n", count, apply)
	return nil
}

func fillVariants(dir, stem string, img image.Image, apply bool) (int, error) {
	count := 0
	for _, w := range imgproc.VariantWidths {
		if w >= img.Bounds().Dx() {
			continue
		}
		path := filepath.Join(dir, fmt.Sprintf("%s-%d.webp", stem, w))
		if _, err := os.Lstat(path); err == nil {
			continue
		} else if !os.IsNotExist(err) {
			return count, err
		}
		data, err := imgproc.MigrationMaster(imgproc.Resize(img, w), false)
		if err != nil {
			return count, err
		}
		fmt.Printf("%s (%d B)\n", path, len(data))
		if apply {
			if err := writeNew(path, data); err != nil {
				return count, err
			}
		}
		count++
	}
	return count, nil
}

// 先写完临时文件再发布，目标存在时绝不覆盖。
func writeNew(path string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".image-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(data)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	if err := os.Chmod(f.Name(), 0644); err != nil {
		return err
	}
	return os.Link(f.Name(), path)
}

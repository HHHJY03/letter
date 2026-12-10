@echo off
cd /d "%~dp0"
echo.
echo  ##################################
echo   #  正在把改动推送到 GitHub...
echo  ##################################
echo.
git add -A
git diff --cached --quiet
if errorlevel 1 (
    git commit -m "update" >nul
    git -c credential.helper= -c credential.helper=store push
    if errorlevel 1 (
        echo.
        echo  [失败] 推送没有成功，把上面的红色提示发给我。
    ) else (
        echo.
        echo  [成功] 大约 1 分钟后，网站会自动更新。
        echo         打开 https://hhhjy03.github.io/letter/ 看效果。
    )
) else (
    echo  没有检测到任何改动，什么都没做。
)
echo.
pause